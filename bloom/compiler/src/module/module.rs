use std::{collections::HashMap, fmt::Debug};

use crate::{
    common::{Span, SpannedString},
    module::{Expression, ExpressionId, ModuleMembers, SymbolUse},
    parser::{Fragment, parser::ParserResult},
};

#[derive(Clone, Copy)]
pub enum ModuleKind {
    Widget,
    Panel,
}

impl Debug for ModuleKind {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Widget => f.write_str("widget"),
            Self::Panel => f.write_str("panel"),
        }
    }
}

#[derive(Debug, Eq, Hash, PartialEq, Clone)]
pub struct LogicalEventName(pub String);

#[derive(Debug, Eq, Hash, PartialEq, Clone)]
pub struct SourceEventName(pub String);

#[derive(Debug, Eq, Hash, PartialEq, Clone)]
pub struct LogicalCommandName(pub String);

#[derive(Debug, Eq, Hash, PartialEq, Clone)]
pub struct SourceCommandName(pub String);

#[derive(Debug, Eq, Hash, PartialEq, Clone)]
pub struct LogicalId(pub String);

#[derive(Debug, Eq, Hash, PartialEq, Clone)]
pub struct SourceId(pub String);

#[derive(Debug, Default)]
pub struct Script {
    pub src: Option<String>,
    pub symbol_uses: Vec<SymbolUse>,
    pub expressions: Vec<Expression>,
    pub members: ModuleMembers,
    pub event_map: HashMap<LogicalEventName, SourceEventName>,
    pub command_map: HashMap<LogicalCommandName, SourceCommandName>,
    pub id_map: HashMap<LogicalId, SourceId>,
}

impl Script {
    pub fn insert_expression(&mut self, expr: Expression) -> ExpressionId {
        let id = self.expressions.len();
        self.expressions.push(expr);

        id
    }

    pub fn get_expression(&self, id: ExpressionId) -> &Expression {
        self.expressions.get(id).unwrap()
    }
}

#[derive(Debug)]
pub struct Template {
    pub root: Option<Fragment>,
    pub dependencies: HashMap<String, Span>, // store the span of the first occurance
    pub has_slots: bool,
    pub named_slots: HashMap<String, Span>,
}

#[derive(Debug)]
pub struct Style {
    pub src: Option<SpannedString>,
}

#[derive(Debug)]
pub struct Module {
    pub name: String,
    pub kind: ModuleKind,
    pub script: Script,
    pub style: Style,
    pub template: Template,
}

impl Module {
    pub fn from_parse_result(
        name: String,
        kind: ModuleKind,
        result: ParserResult,
    ) -> Self {
        Self {
            name,
            kind,
            script: Script {
                src: result.script_src,
                expressions: result.expressions,
                members: result.members,
                symbol_uses: Vec::new(),
                id_map: HashMap::new(),
                event_map: HashMap::new(),
                command_map: HashMap::new(),
            },
            style: Style {
                src: result.style_src,
            },
            template: Template {
                root: Some(result.root),
                dependencies: result.dependencies,
                has_slots: false,
                named_slots: HashMap::new(),
            },
        }
    }
}
