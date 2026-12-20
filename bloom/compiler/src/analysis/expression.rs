use std::collections::HashMap;

use crate::module::{
    Expression, ModuleMemberKind, ModuleMembers, SymbolUse, SymbolUseKind,
};

pub struct ExpressionAnalyzer<'a> {
    interface_delta: &'a HashMap<String, ModuleMembers>,
}

// TODO: do NOT allow `id` and `class` as global members in a module
impl<'a> ExpressionAnalyzer<'a> {
    pub fn new(interface_delta: &'a HashMap<String, ModuleMembers>) -> Self {
        Self { interface_delta }
    }

    pub fn analyze_symbol_uses(
        &self,
        module_name: &str,
        symbol_uses: &mut [SymbolUse],
    ) {
        for symbol_use in symbol_uses {
            // we need to check only the delta interface, as any members that were
            // declared before the semantic pass are already resolved.
            //
            // we skip over local variables and template context variables, as they
            // essentially shallow any resolutions to the global scope
            if !matches!(
                symbol_use.kind,
                SymbolUseKind::Local | SymbolUseKind::TemplateContext
            ) && let Some(member) = self
                .interface_delta
                .get(module_name)
                .unwrap()
                .get(&symbol_use.r#use.string)
            {
                match &member {
                    ModuleMemberKind::Event(_)
                    | ModuleMemberKind::Command(_)
                    | ModuleMemberKind::Reactive(_)
                    | ModuleMemberKind::Function(_)
                    | ModuleMemberKind::RenamedEvent { .. }
                    | ModuleMemberKind::ExposedEvent { .. } => {
                        symbol_use.kind = SymbolUseKind::GlobalFunction
                    }

                    ModuleMemberKind::PrivateState(_)
                    | ModuleMemberKind::PublicState(_) => {
                        symbol_use.kind = SymbolUseKind::GlobalState
                    }

                    ModuleMemberKind::StateProxy { from, to } => {
                        println!("binding state proxy {from}, {to}");
                        symbol_use.kind = SymbolUseKind::GlobalState
                    }

                    ModuleMemberKind::PrivateVariable(_)
                    | ModuleMemberKind::PublicVariable(_) => {
                        symbol_use.kind = SymbolUseKind::GlobalVariable
                    }

                    ModuleMemberKind::ModuleReference { .. } => {
                        symbol_use.kind = SymbolUseKind::ModuleReference
                    }

                    _ => {
                        // TODO: diagnostics
                        println!(
                            "Symbol `{}` resolves to {member:?}, which is invalid",
                            symbol_use.r#use.string,
                        );
                    }
                }
            }

            if matches!(
                symbol_use.kind,
                SymbolUseKind::Unknown | SymbolUseKind::GlobalUnresolved
            ) {
                // TODO: diagnostics
                println!("Unknown symbol `{}`", symbol_use.r#use.string);
            }
        }
    }

    pub fn analyze(
        &mut self,
        module_name: &str,
        expressions: &mut [Expression],
    ) {
        for expression in expressions {
            self.analyze_symbol_uses(module_name, &mut expression.symbol_uses);
        }
    }
}
