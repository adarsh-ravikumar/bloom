use crate::{
    analysis::{AttributeAnalyzer, ExpressionAnalyzer, ModuleContext},
    codegen::GenerateTemplateJs,
    common::Source,
    ir::TemplateIrGen,
    module::{Module, ModuleRegistry, ModuleType},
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
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/text.bloom").unwrap(),
        ),
        (
            "button",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/button.bloom").unwrap(),
        ),
        (
            "slider",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/slider.bloom").unwrap(),
        ),
        (
            "column",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/column.bloom").unwrap(),
        ),
        (
            "row",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/row.bloom").unwrap(),
        ),
        (
            "todo",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/todo.bloom").unwrap(),
        ),
        (
            "input",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/input.bloom").unwrap(),
        ),
        (
            "task",
            ModuleType::Widget,
            Source::from_path("sandbox/widgets/task.bloom").unwrap(),
        ),
        // (
        //     "slider",
        //     ModuleType::Widget,
        //     Source::from_path("sandbox/widgets/slider.bloom").unwrap(),
        // ),
        // (
        //     "inspector",
        //     ModuleType::Panel,
        //     Source::from_path("sandbox/panels/inspector.bloom").unwrap(),
        // ),
    ];

    let mut registry = ModuleRegistry::new();

    for (name, r#type, source) in &sources {
        println!("\n Frontend analysis on module[{:?}]: {}", r#type, name);
        Module::frontend_analysis(
            &mut registry,
            name.to_string(),
            *r#type,
            source,
        );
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
                metadata: &module.metadata,
                expressions: &module.expressions,
                logical_to_source_map: &module.logical_to_source_event,
            };

            attribute_analyzer.visit_module(&module.root, &context);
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
            expression_analyzer.analyze(&module.name, &mut module.expressions);
            expression_analyzer
                .analyze_symbol_uses(&module.name, &mut module.symbol_uses);
        }

        registry.apply_delta(interface_delta);
    };

    let mut style_buffer = String::new();

    for module in &order {
        let module = &mut registry.modules[*module];

        if let Some(root) = &module.root {
            let mut ir_gen = TemplateIrGen::new(root, &slots);
            ir_gen.generate_ir();

            let mut codegen = GenerateTemplateJs::new(
                &ir_gen.ir_nodes,
                &module,
                &exposed_events_map,
                slots.get(&module.name),
            );

            if let Some(style) = &module.style {
                writeln!(&mut style_buffer, "{}", style.string);
            }

            let promote_root = if let Some(root) = &module.root {
                root.nodes.len() == 1
            } else {
                false
            };

            let res = codegen.generate(promote_root);
            let file_name =
                utils::normalize_case(&module.name, utils::Case::SnakeCase);
            let path = format!("sandbox/vite/src/widgets/{}.js", file_name);
            fs::write(path, res);
        }
    }

    fs::write("sandbox/vite/src/styles.css", style_buffer);
}
