use crate::{
    module::Module,
    parser::{
        Attribute, Tag,
        nodes::{AttributeValue, Control, Fragment, FragmentNode, Part},
    },
};

impl Module {
    fn indent(level: usize, ch: char) -> String {
        format!("{ch}  ").repeat(level)
    }

    fn display_part(&self, part: &Part, indent: &str) {
        match part {
            Part::Text(text) => {
                println!("{indent}text: {:?}", text);
            }
            Part::Expression(expr) => {
                println!(
                    "{indent}expr: {:?}",
                    self.script.get_expression(*expr).source.string
                );
            }
        }
    }

    fn display_parts(&self, parts: &[Part], indent: &str) {
        for part in parts {
            self.display_part(part, indent);
        }
    }

    fn display_attributes(&self, elem: &Tag, indent: &str) {
        print!("{indent}attribs: [");

        if elem.attributes.is_empty() {
            println!("]");
            return;
        }

        println!();

        for attrib in &elem.attributes {
            match attrib {
                Attribute::Regular(attrib) => {
                    let name = &attrib.name.string;

                    match &attrib.value {
                        AttributeValue::True => {
                            println!("{indent}   {name},");
                        }

                        AttributeValue::Expression(expr) => {
                            println!(
                                "{indent}   {name}: {}",
                                self.script.get_expression(*expr).source.string
                            );
                        }

                        AttributeValue::Parts(parts) => {
                            println!("{indent}   {name}:");
                            self.display_parts(
                                parts,
                                &format!("{indent}      "),
                            );
                        }
                    }
                }

                Attribute::Binding(attrib) => {
                    print!(
                        "{indent}   {} -> {}",
                        &attrib.bind_from.string, &attrib.bind_to.string,
                    );

                    if let Some(value) = &attrib.value {
                        match value {
                            AttributeValue::Expression(expr) => {
                                println!(
                                    " = {}",
                                    self.script
                                        .get_expression(*expr)
                                        .source
                                        .string
                                );
                            }
                            AttributeValue::Parts(parts) => {
                                println!(" =");
                                self.display_parts(
                                    parts,
                                    &format!("{indent}      "),
                                );
                            }
                            _ => println!(),
                        }
                    } else {
                        println!();
                    }
                }
            }
        }

        println!("{indent}]");
    }

    fn display_fragment(&self, frag: &Fragment, level: usize, ch: char) {
        let base_indent = Self::indent(level, ch);
        let child_indent = format!("{base_indent}{ch}  ");

        for node in &frag.nodes {
            match node {
                FragmentNode::Tag(elem) => {
                    println!("{base_indent}tag");
                    println!("{child_indent}name: {}", elem.name);

                    self.display_attributes(elem, &child_indent);

                    if let Some(fragment) = &elem.fragment {
                        println!("{child_indent}fragment:");
                        self.display_fragment(fragment, level + 2, '|');
                    }
                }

                FragmentNode::Text(text) => {
                    println!("{base_indent}text: {:?}", text);
                }

                FragmentNode::Expression(expr) => {
                    println!(
                        "{base_indent}expr: {:?}",
                        self.script.get_expression(*expr).source.string
                    );
                }

                FragmentNode::Parts(parts) => {
                    println!("{base_indent}parts:");
                    self.display_parts(parts, &child_indent);
                }

                FragmentNode::Control(control) => match control {
                    Control::If(if_block) => {
                        println!(
                            "{base_indent}if: {:?}",
                            self.script
                                .get_expression(if_block.condition)
                                .source
                                .string
                        );

                        self.display_fragment(&if_block.body, level + 1, '|');

                        for elif in &if_block.elifs {
                            println!(
                                "{base_indent}elif: {:?}",
                                self.script
                                    .get_expression(elif.condition)
                                    .source
                                    .string
                            );

                            self.display_fragment(&elif.body, level + 1, '|');
                        }

                        if let Some(else_body) = &if_block.else_body {
                            println!("{base_indent}else");
                            self.display_fragment(else_body, level + 1, '|');
                        }
                    }

                    Control::Each(each_block) => {
                        println!("{base_indent}each:");
                        println!(
                            "{child_indent}expr: {:?}",
                            self.script
                                .get_expression(each_block.expression)
                                .source
                                .string
                        );
                        println!(
                            "{child_indent}context: {:?}",
                            each_block.context.string
                        );

                        self.display_fragment(&each_block.body, level + 2, '|');
                    }
                },
            }
        }
    }

    pub fn display(&self) {
        println!("AST");
        if let Some(root) = &self.template.root {
            self.display_fragment(root, 0, '|');
        }

        println!("\nScript Data");
        for (name, mem) in &self.script.members {
            println!("{}: {:?}", name, mem);
        }

        println!("\nDependencies");
        for (name, occ) in &self.template.dependencies {
            println!("{} [{}]", name, occ);
        }
    }
}
