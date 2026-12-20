use crate::{
    codegen::GenerateTemplateJs,
    common::{Span, SpannedString},
    module::{SymbolUse, SymbolUseKind},
    utils,
};

impl<'a> GenerateTemplateJs<'a> {
    pub fn rewrite_js(
        &self,
        source: &String,
        sites: &[SymbolUse],
        span_offset: usize,
    ) -> String {
        let mut res = String::new();

        let mut prev_use_end = 0usize;

        for r#use in sites {
            let span_str = &r#use.r#use;
            let span = Span::new(
                span_str.span.start - span_offset,
                span_str.span.end - span_offset,
            );

            // push string before use
            res.push_str(&source[prev_use_end..span.start]);

            if r#use.object_property_shorthand {
                res.push_str(&span_str.string);
                res.push_str(": ");
            }

            // transform the use
            match r#use.kind {
                SymbolUseKind::GlobalState => {
                    res.push_str("this.");

                    let state_name = utils::normalize_case(
                        &span_str.string,
                        utils::Case::CamelCase,
                    );

                    res.push_str(&state_name);

                    res.push_str(".value");
                }

                SymbolUseKind::GlobalVariable
                | SymbolUseKind::ModuleReference
                | SymbolUseKind::GlobalFunction => {
                    res.push_str("this.");

                    // let name = utils::normalize_case(
                    //     &span_str.string,
                    //     utils::Case::CamelCase,
                    // );

                    res.push_str(&span_str.string);
                }

                SymbolUseKind::TemplateContext => {
                    let state_name = utils::normalize_case(
                        &span_str.string,
                        utils::Case::CamelCase,
                    );

                    res.push_str(&state_name);

                    res.push_str(".value");
                }

                SymbolUseKind::Local | SymbolUseKind::Unknown => {
                    res.push_str(&span_str.string);
                }

                SymbolUseKind::GlobalUnresolved => unreachable!(),
            }

            prev_use_end = span.end;
        }

        // flush what's left
        res.push_str(&source[prev_use_end..]);

        res
    }

    pub fn rewrite_expression(&self, expr_id: usize) -> String {
        let expr = &self.module.script.expressions[expr_id];
        let source = &expr.source.string;

        if expr.symbol_uses.is_empty() {
            source.clone()
        } else {
            self.rewrite_js(source, &expr.symbol_uses, 0)
        }
    }

    pub fn rewrite_span_in_script(&self, source: &SpannedString) -> String {
        let mut l = 0usize;
        let mut r = self.module.script.symbol_uses.len();

        // find first use with start >= source.span.start
        while l < r {
            let mid = l + (r - l) / 2;

            if self.module.script.symbol_uses[mid].r#use.span.start
                < source.span.start
            {
                l = mid + 1;
            } else {
                r = mid;
            }
        }

        let start: usize = l;

        let mut r = self.module.script.symbol_uses.len();
        let mut l = start;

        // find first use with start > source.span.end
        while l < r {
            let mid = l + (r - l) / 2;

            if self.module.script.symbol_uses[mid].r#use.span.start
                <= source.span.end
            {
                l = mid + 1;
            } else {
                r = mid;
            }
        }

        let end = l;

        let symbol_uses = &self.module.script.symbol_uses[start..end];

        if symbol_uses.is_empty() {
            source.string.clone()
        } else {
            self.rewrite_js(&source.string, symbol_uses, source.span.start)
        }
    }
}
