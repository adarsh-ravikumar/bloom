use core::slice;
use std::fmt::Write;

use std::collections::HashMap;

use crate::module::{Module, ModuleKind, SlotMembers};
use crate::{
    common::EMPTY_SPAN, ir::IrNode, module::ModuleMemberKind,
    parser::TagNamespace, utils,
};

pub struct GenerateTemplateJs<'a> {
    ir: &'a [IrNode],
    pub module: &'a Module,
    slot: Option<&'a SlotMembers>,
    buffer: String,
    exposed_event_map: &'a HashMap<String, Option<String>>,
    capture_widget_reference: Option<(String, usize)>,
}

macro_rules! write_buffer {
    ($this:ident, $($arg:tt)*) => {
       write!(&mut $this.buffer, $($arg)*).expect("write to buffer failed")
    };
}

impl<'a> GenerateTemplateJs<'a> {
    pub fn new(
        ir: &'a [IrNode],
        module: &'a Module,
        exposed_event_map: &'a HashMap<String, Option<String>>,
        slot: Option<&'a SlotMembers>,
    ) -> Self {
        Self {
            ir,
            buffer: String::new(),
            module,
            exposed_event_map,
            capture_widget_reference: None,
            slot,
        }
    }

    fn generate_attribute_value<'b>(
        &mut self,
        ir: &mut slice::Iter<'b, IrNode>,
    ) {
        let mut in_parts = false;

        loop {
            let value = ir.next().expect("attribute value missing");

            match value {
                IrNode::StartParts { .. } => {
                    in_parts = true;
                    write_buffer!(self, "new Bloom.Derived(() => `");
                }

                IrNode::EndParts { .. } => {
                    in_parts = false;
                    write_buffer!(self, "`)");
                }

                IrNode::Text { value } => {
                    write_buffer!(self, "{value}");
                }

                IrNode::Expression { expr_id } => {
                    let expr = self.rewrite_expression(*expr_id);

                    if in_parts {
                        write_buffer!(self, "${{{expr}}}");
                    } else {
                        write_buffer!(self, "new Bloom.Derived(() => {expr})");
                    }
                }

                IrNode::AttributeTrue => {
                    write_buffer!(self, "true");
                }

                _ => {
                    panic!("invalid attribute value: {:?}", value);
                }
            }

            if !in_parts {
                break;
            }
        }
    }

    fn generate_imports(&mut self) {
        write_buffer!(self, "import * as Bloom from \"../bloom.js\"\n\n",);

        for dep in self.module.template.dependencies.keys() {
            // TODO: handle panel as dep
            write_buffer!(
                self,
                "import {} from \"@widgets/{}.js\"\n",
                utils::normalize_case(dep, utils::Case::PascalCase),
                utils::normalize_case(dep, utils::Case::SnakeCase)
            )
        }
    }

    fn generate_build(&mut self) {
        let mut ir = self.ir.iter();

        while let Some(node) = ir.next() {
            match node {
                IrNode::StartParts { id } => {
                    write_buffer!(self, "const w{id} = new Bloom.Parts([");
                }

                IrNode::EndParts { id, parent } => {
                    if *parent == 0 {
                        write_buffer!(self, "]);\nthis.appendChild(w{id});\n");
                    } else {
                        write_buffer!(
                            self,
                            "]);\nw{parent}.appendChild(w{id});\n"
                        );
                    }
                }

                IrNode::Text { value } => {
                    write_buffer!(self, "`{value}`,");
                }

                IrNode::Expression { expr_id } => {
                    let expr = self.rewrite_expression(*expr_id);

                    write_buffer!(
                        self,
                        "new Bloom.Derived(() => `${{{expr}}}`),",
                    );
                }

                IrNode::StartTag { name, id } => {
                    write_buffer!(self, "const w{id} = ",);

                    match &name.namespace {
                        Some(TagNamespace::Platform(_)) => {
                            write_buffer!(
                                self,
                                "new Bloom.Platform(\"{}\");\n",
                                name.string()
                            );
                        }

                        _ => {
                            write_buffer!(
                                self,
                                "new {}();\n",
                                utils::normalize_case(
                                    name.string(),
                                    utils::Case::PascalCase
                                )
                            );
                        }
                    }
                }

                IrNode::UseSlot { name, id, parent } => {
                    write_buffer!(self, "const w{id} = ",);

                    if name.span() == EMPTY_SPAN {
                        write_buffer!(self, "w{parent}.slot;\n",);
                    } else {
                        write_buffer!(
                            self,
                            "w{parent}.slot[\"{}\"];\n",
                            name.string()
                        );
                    }
                }

                IrNode::EndTag { id, parent } => {
                    write_buffer!(self, "w{id}.build();\n");

                    if let Some((source_id, id)) =
                        &self.capture_widget_reference
                    {
                        write_buffer!(
                            self,
                            "this.{source_id} = w{id}.interface;\n"
                        );

                        self.capture_widget_reference = None;
                    }

                    if *parent == 0 {
                        write_buffer!(self, "this.appendChild(w{id});\n");
                    } else {
                        write_buffer!(self, "w{parent}.appendChild(w{id});\n");
                    }
                }

                IrNode::StartAttributeList => {
                    continue;
                }

                IrNode::EndAttributeList => {
                    continue;
                }

                IrNode::AttributeName { name, id } => {
                    let name =
                        utils::normalize_case(name, utils::Case::CamelCase);

                    if name == "id" {
                        let IrNode::Expression { expr_id } = ir.next().unwrap()
                        else {
                            panic!("template id must be an expression")
                        };

                        let source_id = &self.module.script.expressions
                            [*expr_id]
                            .source
                            .string;

                        let logical_id = utils::normalize_case(
                            &self.module.script.expressions[*expr_id]
                                .source
                                .string,
                            utils::Case::SnakeCase,
                        );

                        write_buffer!(
                            self,
                            "w{id}.templateId = \"{logical_id}\";\n",
                        );

                        self.capture_widget_reference =
                            Some((source_id.clone(), *id));

                        continue;
                    }

                    write_buffer!(self, "w{id}.setAttribute(\"{name}\", ");

                    self.generate_attribute_value(&mut ir);
                    write_buffer!(self, ");\n");
                }

                IrNode::AttributeBindEvent { event, id } => {
                    let IrNode::Expression { expr_id } =
                        ir.next().expect("Expected value on event binding")
                    else {
                        panic!("Expected expression for event binding")
                    };

                    let expr = self.rewrite_expression(*expr_id);

                    write_buffer!(
                        self,
                        "$._cleanup.push(w{id}.events.on(\"{event}\", (e) => {{(\n{expr}\n)(e);\n}}));\n"
                    );
                }

                IrNode::AttributeExposeEvent {
                    source_event,
                    tag_id,
                    id,
                } => {
                    let logical_id = utils::normalize_case(
                        &self.module.script.expressions[*tag_id].source.string,
                        utils::Case::SnakeCase,
                    );

                    let logical_event_name =
                        format!("{logical_id}_{source_event}",);

                    let event_name = if let Some(name) =
                        self.exposed_event_map.get(&logical_event_name)
                    {
                        name.as_deref().unwrap_or(&logical_event_name)
                    } else {
                        &logical_event_name
                    };

                    let event_string = utils::normalize_case(
                        source_event,
                        utils::Case::SnakeCase,
                    );

                    let fn_name = utils::normalize_case(
                        event_name,
                        utils::Case::CamelCase,
                    );

                    write_buffer!(
                        self,
                        "$._cleanup.push(w{id}.events.on(\"{event_string}\", (e) => {{this.{fn_name}(e)}}));\n"
                    );
                }

                IrNode::AttributeBindState {
                    from,
                    to,
                    id,
                    has_value,
                } => {
                    let from =
                        utils::normalize_case(from, utils::Case::CamelCase);

                    let to = utils::normalize_case(to, utils::Case::CamelCase);

                    write_buffer!(
                        self,
                        "w{id}.{from} = new Bloom.Derived({{\nget: () => this.{to}.value,\nset: value => this.{to}.value = value\n}});\n"
                    );

                    if *has_value {
                        write_buffer!(self, "w{id}.{from}.value = ");
                        self.generate_attribute_value(&mut ir);
                        write_buffer!(self, ";\n");
                    }
                }

                IrNode::DeclareSlot { name, parent } => {
                    let accessor = if let Some(name) = name {
                        format!("this.slot[\"{name}\"]")
                    } else {
                        String::from("this.slot")
                    };

                    if *parent == 0usize {
                        write_buffer!(self, "this.appendChild({accessor});\n")
                    } else {
                        write_buffer!(
                            self,
                            "w{parent}.appendChild({accessor});\n"
                        )
                    }
                }

                IrNode::StartIfBlock { id } => {
                    write_buffer!(
                        self,
                        "const condition{id} = new Bloom.Conditional();\n"
                    );
                }

                IrNode::EndIfBlock { id, parent } => {
                    if *parent == 0 {
                        write_buffer!(
                            self,
                            "this.appendChild(condition{id});\n"
                        )
                    } else {
                        write_buffer!(
                            self,
                            "w{parent}.appendChild(condition{id});\n"
                        )
                    }

                    write_buffer!(self, "condition{id}.update();\n")
                }

                IrNode::StartCaseBlock {
                    test,
                    id,
                    parent_block,
                } => match test {
                    Some(test) => {
                        let expression = self.rewrite_expression(*test);

                        write_buffer!(
                            self,
                            "condition{parent_block}.case(new Bloom.Derived(() => {expression}), (w{id}) => {{\n"
                        )
                    }

                    None => {
                        write_buffer!(
                            self,
                            "condition{parent_block}.default((w{id}) => {{\n"
                        )
                    }
                },

                IrNode::EndCaseBlock => {
                    write_buffer!(self, "}});\n")
                }

                IrNode::StartEachBlock {
                    iterable,
                    id,
                    context,
                    key,
                } => {
                    let expression = self.rewrite_expression(*iterable);

                    write_buffer!(self, "const each{id} = new Bloom.Each(");

                    if let Some(key) = key {
                        let key = self.rewrite_expression(*key);
                        write_buffer!(self, "({context}) => {key}, ")
                    } else {
                        write_buffer!(self, "undefined, ")
                    }

                    write_buffer!(
                        self,
                        "new Bloom.Derived(() => {expression}), ($, {context}, w{id}) => {{\n"
                    );
                }

                IrNode::EndEachBlock { id, parent } => {
                    if *parent == 0 {
                        write_buffer!(
                            self,
                            "}});\nthis.appendChild(each{id});"
                        );
                    } else {
                        write_buffer!(
                            self,
                            "}});\nw{parent}.appendChild(each{id});\n"
                        );
                    }

                    write_buffer!(self, "each{id}.update();\n");
                }
                _ => continue,
            }
        }
    }

    fn generate_module_functions(&mut self) {
        for (name, member) in &self.module.script.members {
            match member {
                ModuleMemberKind::Event(e) => {
                    let e = e.as_ref().unwrap_or_else(|| {
                        panic!("Function {name} cannot be None")
                    });

                    let body = self.rewrite_span_in_script(&e.body);

                    write_buffer!(
                        self,
                        "{}(...params) {{\nconst value = ({} => {}\n)(...params);\n",
                        utils::normalize_case(
                            &e.source_name,
                            utils::Case::CamelCase
                        ),
                        e.params,
                        body
                    );

                    let logical_event_name = utils::normalize_case(
                        &e.source_name,
                        utils::Case::SnakeCase,
                    );

                    write_buffer!(
                        self,
                        "this.events.emit(this.id, \"{}\", value);\nreturn value;\n}}\n",
                        logical_event_name
                    );
                }

                ModuleMemberKind::Command(f) => {
                    let f = f.as_ref().unwrap();
                    let body = self.rewrite_span_in_script(&f.body);

                    write_buffer!(
                        self,
                        "{}{}{}\n",
                        utils::normalize_case(
                            &f.source_name,
                            utils::Case::CamelCase
                        ),
                        f.params,
                        body
                    );
                }

                ModuleMemberKind::Function(f) => {
                    let body = self.rewrite_span_in_script(&f.body);

                    write_buffer!(
                        self,
                        "{}{}{}\n",
                        utils::normalize_case(
                            &f.source_name,
                            utils::Case::CamelCase
                        ),
                        f.params,
                        body
                    );
                }

                ModuleMemberKind::RenamedEvent { to, .. } => {
                    let to_fn_name =
                        utils::normalize_case(&to, utils::Case::CamelCase);

                    let to_event_name =
                        utils::normalize_case(&to, utils::Case::SnakeCase);

                    write_buffer!(
                        self,
                        "{to_fn_name}(e) {{\nthis.events.emit(this.id, \"{to_event_name}\", e);\nreturn e;\n}}\n"
                    )
                }

                ModuleMemberKind::ExposedEvent { prefix, event } => {
                    let event_name = format!("{prefix}_{event}",);

                    let event_string = utils::normalize_case(
                        &event_name,
                        utils::Case::SnakeCase,
                    );

                    let fn_name = utils::normalize_case(
                        &event_name,
                        utils::Case::CamelCase,
                    );

                    write_buffer!(
                        self,
                        "{fn_name}(e) {{\nthis.events.emit(this.id, \"{event_string}\", e);\nreturn e;\n}}\n"
                    );
                }

                _ => continue,
            }
        }
    }

    fn generate_interface_getter(&mut self) {
        write_buffer!(self, "get interface () {{\nreturn {{\n");
        for member in self.module.script.members.values() {
            match member {
                ModuleMemberKind::ModuleReference { source_id, .. } => {
                    write_buffer!(
                        self,
                        "{}: this.{},\n",
                        source_id.0,
                        source_id.0
                    )
                }

                ModuleMemberKind::Event(e) => {
                    let e = e.as_ref().unwrap();
                    write_buffer!(
                        self,
                        "{}: (...args) => this.{}(...args),\n",
                        e.source_name,
                        e.source_name
                    )
                }

                ModuleMemberKind::ExposedEvent { prefix, event } => {
                    let logical_name = format!("{prefix}_{event}");

                    let event_name = utils::normalize_case(
                        &logical_name,
                        utils::Case::CamelCase,
                    );

                    write_buffer!(
                        self,
                        "{event_name}: (...args) => this.{event_name}(...args),\n",
                    )
                }

                ModuleMemberKind::RenamedEvent { to, .. } => {
                    write_buffer!(self, "{to}: this.{to},\n",)
                }

                ModuleMemberKind::Command(e) => {
                    let e = e.as_ref().unwrap();
                    write_buffer!(
                        self,
                        "{}: (...args) => this.{}(...args),\n",
                        e.source_name,
                        e.source_name
                    )
                }

                ModuleMemberKind::PublicState(v) => {
                    write_buffer!(
                        self,
                        "{}: this.{},\n",
                        v.source_name,
                        v.source_name
                    )
                }

                ModuleMemberKind::PublicVariable(v) => {
                    write_buffer!(
                        self,
                        "{}: this.{},\n",
                        v.source_name,
                        v.source_name
                    )
                }

                _ => continue,
            }
        }

        write_buffer!(self, "}};\n}}\n");
    }

    fn generate_module_variables(&mut self) {
        let mut event_list = Vec::new();

        let mod_kind = match self.module.kind {
            ModuleKind::Widget => "Widget",
            ModuleKind::Panel => "Panel",
        };

        write_buffer!(
            self,
            "this.setClasses(\"BLOOM-INTRINSIC\", \"b-{}\");\n",
            self.module.name
        );

        for member in self.module.script.members.values() {
            match member {
                ModuleMemberKind::PrivateVariable(v) => {
                    write_buffer!(
                        self,
                        "this.{} = {};\n",
                        utils::normalize_case(
                            &v.source_name,
                            utils::Case::CamelCase
                        ),
                        v.init.as_deref().unwrap_or("undefined")
                    );
                }

                ModuleMemberKind::PublicVariable(v) => {
                    write_buffer!(
                        self,
                        "this.{} = {};\n",
                        utils::normalize_case(
                            &v.source_name,
                            utils::Case::CamelCase
                        ),
                        v.init.as_deref().unwrap_or("undefined")
                    );
                }

                ModuleMemberKind::PrivateState(v) => {
                    write_buffer!(
                        self,
                        "this.{} = new Bloom.State({});\n",
                        utils::normalize_case(
                            &v.source_name,
                            utils::Case::CamelCase
                        ),
                        v.init.as_deref().unwrap_or("undefined")
                    );
                }

                ModuleMemberKind::PublicState(v) => {
                    write_buffer!(
                        self,
                        "this.{} = new Bloom.State({});\n",
                        utils::normalize_case(
                            &v.source_name,
                            utils::Case::CamelCase
                        ),
                        v.init.as_deref().unwrap_or("undefined")
                    );
                }

                ModuleMemberKind::StateProxy { to, .. } => {
                    write_buffer!(
                        self,
                        "this.{} = new Bloom.State(undefined); // STATE PROXY\n",
                        utils::normalize_case(to, utils::Case::CamelCase),
                    );
                }

                ModuleMemberKind::Event(f) => {
                    let source_name = &f.as_ref().unwrap().source_name;

                    write_buffer!(
                        self,
                        "this.{source_name} = this.{source_name}.bind(this);\n",
                    );

                    let logical_event_name = utils::normalize_case(
                        source_name,
                        utils::Case::SnakeCase,
                    );

                    event_list.push(logical_event_name)
                }

                ModuleMemberKind::RenamedEvent { to, .. } => {
                    write_buffer!(self, "this.{to} = this.{to}.bind(this);\n",);

                    event_list.push(utils::normalize_case(
                        to,
                        utils::Case::SnakeCase,
                    ));
                }

                ModuleMemberKind::ExposedEvent { prefix, event } => {
                    let fn_name = utils::normalize_case(
                        &format!("{prefix}_{event}"),
                        utils::Case::CamelCase,
                    );

                    write_buffer!(
                        self,
                        "this.{fn_name} = this.{fn_name}.bind(this);\n",
                    );

                    event_list.push(utils::normalize_case(
                        &format!("{prefix}_{event}"),
                        utils::Case::SnakeCase,
                    ));
                }

                ModuleMemberKind::Command(f) => {
                    let source_name = &f.as_ref().unwrap().source_name;

                    write_buffer!(
                        self,
                        "this.{source_name} = this.{source_name}.bind(this);\n",
                    );
                }

                ModuleMemberKind::Function(f) => {
                    let source_name = &f.source_name;

                    write_buffer!(
                        self,
                        "this.{source_name} = this.{source_name}.bind(this);\n",
                    );
                }

                ModuleMemberKind::ModuleReference { source_id, .. } => {
                    write_buffer!(
                        self,
                        "this.{} = undefined; // WIDGET BINDING\n",
                        source_id.0
                    )
                }

                _ => continue,
            }
        }

        // write the event list
        write_buffer!(self, "this.events = new Bloom.{}EventMap([", mod_kind);
        for e in &event_list {
            write_buffer!(self, "\"{e}\", ");
        }
        write_buffer!(self, "]);\n");

        // slots
        if let Some(slot) = self.slot {
            match slot {
                SlotMembers::Unnamed => {
                    write_buffer!(self, "this.slot = new Bloom.Slot();\n");
                }

                SlotMembers::Named(slots) => {
                    write_buffer!(self, "this.slot = {{");
                    for name in slots.keys() {
                        write_buffer!(self, "\"{name}\": new Bloom.Slot(),");
                    }
                    write_buffer!(self, "}};\n");
                }
            }
        }
    }

    pub fn generate(&mut self, kind: ModuleKind, promote_root: bool) -> String {
        let mut res = String::new();

        self.generate_imports();
        writeln!(&mut res, "{}\n", self.buffer)
            .expect("Write to result buffer failed");

        self.buffer.clear();

        let module_name =
            utils::normalize_case(&self.module.name, utils::Case::PascalCase);

        let kind = match kind {
            ModuleKind::Widget => "Widget",
            ModuleKind::Panel => "Panel",
        };

        write!(
            &mut res,
            "export default class {module_name} extends Bloom.{kind} {{\nconstructor() {{\nsuper('{}');\n",
            &self.module.name
        ).expect("Write to result buffer failed");

        self.generate_module_variables();

        write!(&mut res, "{}\n}}\n", self.buffer)
            .expect("Write to result buffer failed");

        self.buffer.clear();

        self.generate_module_functions();

        writeln!(&mut res, "{}", self.buffer)
            .expect("Write to result buffer failed");

        self.buffer.clear();

        self.generate_interface_getter();

        writeln!(&mut res, "{}", self.buffer)
            .expect("Write to result buffer failed");

        self.buffer.clear();

        self.generate_build();

        write!(&mut res, "build () {{\nconst $ = this;\n{}\n", self.buffer,)
            .expect("Write to result buffer failed");

        if promote_root {
            writeln!(&mut res, "this.setRoot(w1);",)
                .expect("Write to result buffer failed");
        }

        writeln!(&mut res, "super.build();\n}}")
            .expect("Write to result buffer failed");

        writeln!(&mut res, "}}").expect("Write to result buffer failed");

        res
    }
}
