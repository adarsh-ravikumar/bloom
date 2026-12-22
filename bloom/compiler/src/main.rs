use oxc_allocator::Allocator as OxcAllocator;

use crate::{
    analysis::{
        AttributeAnalyzer, ExpressionAnalyzer, ModuleContext, ScriptAnalyzer,
    },
    codegen::GenerateTemplateJs,
    common::Source,
    ir::TemplateIrGen,
    module::{Module, ModuleKind, ModuleRegistry},
    parser::Parser,
};

use std::{fmt::Write, fs};

mod analysis;
mod codegen;
mod common;
mod diagnostic;
// mod discover;
mod ir;
mod module;
mod parser;
mod utils;

fn main() {
    let sources = [
        (
            "text",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/text.bloom").unwrap(),
        ),
        (
            "button",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/button.bloom").unwrap(),
        ),
        (
            "slider",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/slider.bloom").unwrap(),
        ),
        (
            "column",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/column.bloom").unwrap(),
        ),
        (
            "row",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/row.bloom").unwrap(),
        ),
        (
            "todo",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/todo.bloom").unwrap(),
        ),
        (
            "input",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/input.bloom").unwrap(),
        ),
        (
            "task",
            ModuleKind::Widget,
            Source::from_path("sandbox/widgets/task.bloom").unwrap(),
        ),
        (
            "inspector",
            ModuleKind::Panel,
            Source::from_path("sandbox/panels/inspector.bloom").unwrap(),
        ),
        (
            "viewer",
            ModuleKind::Panel,
            Source::from_path("sandbox/panels/viewer.bloom").unwrap(),
        ),
    ];

    let mut registry = ModuleRegistry::new();

    for (name, kind, source) in &sources {
        println!("\n Frontend analysis on module[{:?}]: {}", kind, name);

        let mut parser = Parser::new(source);
        let result = parser.parse();

        let mut module =
            Module::from_parse_result(name.to_string(), *kind, result);

        let oxc_allocator = OxcAllocator::new();
        ScriptAnalyzer::new().analyze(&mut module, &oxc_allocator);

        if name == &"slider" {
            println!("SLIDER SYMBOL USES");
            println!("{:?}", module.script.symbol_uses);
        }

        registry.register(name.to_string(), module);
    }

    // println!("\nPerforming dependency analysis:");
    let order = registry.analyze_dependencies();

    // println!("{order:?}");

    // println!("\nPerforming template analysis:");

    let (interface_delta, exposed_events_map, slots) = {
        let mut attribute_analyzer = AttributeAnalyzer::new(&registry);

        for module in &order {
            let module = &registry.modules[*module];

            let context = ModuleContext {
                name: &module.name,
                members: &module.script.members,
                expressions: &module.script.expressions,
                logical_to_source_map: &module.script.event_map,
            };

            attribute_analyzer.visit_module(&module.template.root, &context);
        }

        (
            attribute_analyzer.interface_delta,
            attribute_analyzer.exposed_event_map,
            attribute_analyzer.slots,
        )
    };

    {
        let mut expression_analyzer = ExpressionAnalyzer::new(&interface_delta);

        for module in &order {
            let module = &mut registry.modules[*module];
            println!("\n Expression analysis on module: {}", module.name);
            expression_analyzer
                .analyze(&module.name, &mut module.script.expressions);
            expression_analyzer.analyze_symbol_uses(
                &module.name,
                &mut module.script.symbol_uses,
            );
        }

        registry.apply_delta(interface_delta);
    };

    let mut style_buffer = String::new();

    for module in &order {
        let module = &mut registry.modules[*module];

        if let Some(root) = &module.template.root {
            let mut ir_gen = TemplateIrGen::new(root, &slots);
            ir_gen.generate_ir();

            let mut codegen = GenerateTemplateJs::new(
                &ir_gen.ir_nodes,
                &module,
                &exposed_events_map,
                slots.get(&module.name),
            );

            if let Some(style) = &module.style.src {
                writeln!(&mut style_buffer, "{}", style.string);
            }

            let promote_root = if matches!(module.kind, ModuleKind::Widget)
                && let Some(root) = &module.template.root
            {
                root.nodes.len() == 1
            } else {
                false
            };

            let res = codegen.generate(module.kind, promote_root);
            let file_name =
                utils::normalize_case(&module.name, utils::Case::SnakeCase);
            let path = format!(
                "../../sandbox/app/src/{:?}s/{}.js",
                module.kind, file_name
            );
            fs::write(path, res);
        }
    }

    fs::write("../../sandbox/app/src/styles.css", style_buffer);
}
