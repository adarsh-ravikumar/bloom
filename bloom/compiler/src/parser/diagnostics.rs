use crate::{
    common::{Span, SpannedString},
    diagnostic::{
        Diagnostic, DiagnosticClass, DiagnosticSeverity, IdentType, Label,
        LabelKind,
    },
    parser::Parser,
};

impl<'a> Parser<'a> {
    fn reached_fatal_eof(&self) -> bool {
        // an unclosed expression or quoted attribute value is guaranteed to
        // exhaust the source and reach EOF. any diagnostics produced after
        // this point are cascading errors and hence should be discarded
        // this check is run every time a diagnostic gets emitted (see parser/diagnostics.rs)
        if let Some(last) = self.diagnostics.last() {
            return matches!(
                last.class,
                DiagnosticClass::UnclosedExpression
                    | DiagnosticClass::UnclosedQuotedValue
                    | DiagnosticClass::UnclosedComment
                    | DiagnosticClass::UnclosedControlHeader
            );
        }

        false
    }

    pub fn emit_invalid_tag_name(&mut self, start: usize, end: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(
        Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::InvalidIdentifier(IdentType::Tag),
            msg: "invalid tag name".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "invalid tag name".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
                "tag names must start with a letter or _ and can contain letters, numbers, $, _, and - only"
                    .into(),
            ],
        })
    }

    pub fn emit_invalid_control_name(&mut self, start: usize, end: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::InvalidIdentifier(IdentType::Tag),
            msg: "invalid control block name".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "invalid control block name".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec!["valid control block are if, elif, else, each".into()],
        })
    }

    pub fn emit_invalid_closing_tag_name(&mut self, start: usize, end: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::InvalidIdentifier(IdentType::Tag),
            msg: "invalid closing tag name".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "invalid closing tag name".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
                "tag names must start with a letter or _ and can contain letters, numbers, $, _, and - only"
                    .into(),
            ],
        })
    }

    pub fn emit_invalid_attribute_name(&mut self, start: usize, end: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::InvalidIdentifier(IdentType::Attribute),
            msg: "invalid attribute name".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "invalid attribute name".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
                "attribute names must start with a letter or _ and can contain letters, numbers, $, _, and - only"
                    .into(),
            ],
        })
    }

    pub fn emit_invalid_each_context_name(&mut self, start: usize, end: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::InvalidIdentifier(IdentType::EachContext),
            msg: "invalid each context name".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "invalid each context name".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
                "'each' context name must start with a letter or _ and can contain letters, numbers, $, _, and - only"
                    .into(),
            ],
        })
    }

    pub fn emit_expect_open_tag_end(&mut self, open: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedToken,
            msg: "expected end of opening tag".into(),
            location: Span::new(self.pos, self.pos),
            labels: vec![
                Label {
                    span: Span::new(self.pos, self.pos),
                    msg: "expected '/>' or '>'".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: Span::new(open, open),
                    msg: "tag opened here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_expect_close_tag_end(&mut self, open: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        let close = Span::new(self.pos, self.pos);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedToken,
            msg: "expected end of closing tag".into(),
            location: close,
            labels: vec![
                Label {
                    span: close,
                    msg: "expected '>'".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: open,
                    msg: "closing tag starts here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_mismatched_tag(&mut self, open: Span, close: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::MismatchedTag,
            msg: "mismatched closing tag".into(),
            location: close,
            labels: vec![
                Label {
                    span: close,
                    msg: "closing tag does not match".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: open,
                    msg: "tag opened here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_tag_eof(&mut self, open: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedTag,
            msg: "this tag was never closed".into(),
            location: open,
            labels: vec![
                Label {
                    span: open,
                    msg: "this tag was never closed".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: self.src.eof(),
                    msg: "reached end of file here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_tag(&mut self, open: Span, close: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedTag,
            msg: "this tag was never closed".into(),
            location: open,
            labels: vec![
                Label {
                    span: open,
                    msg: "this tag was never closed".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: close,
                    msg: format!("{} closed here", self.src.view_span(close)),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_stray_closing_tag(&mut self) {
        if self.reached_fatal_eof() {
            return;
        }

        let span = Span::new(self.pos, self.pos + 2);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::StrayClosing,
            msg: "stray closing tag".into(),
            location: span,
            labels: vec![Label {
                span,
                msg: "closing tag is not expected here".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![],
        });
    }

    pub fn emit_stray_closing_block(&mut self) {
        if self.reached_fatal_eof() {
            return;
        }

        let span = Span::new(self.pos, self.pos + 2);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::StrayClosing,
            msg: "stray closing block".into(),
            location: span,
            labels: vec![Label {
                span,
                msg: "closing block is not expected here".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![],
        });
    }

    pub fn emit_stray_control_case(&mut self) {
        if self.reached_fatal_eof() {
            return;
        }

        let span = Span::new(self.pos, self.pos + 2);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::StrayClosing,
            msg: "stray control case".into(),
            location: span,
            labels: vec![Label {
                span,
                msg: "control case is not expected here".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_expression(&mut self, expr_start: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        let open = Span::new(expr_start, expr_start + 1);
        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedExpression,
            msg: "this expression was never closed".into(),
            location: open,
            labels: vec![
                Label {
                    span: open,
                    msg: "expression starts here".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: self.src.eof(),
                    msg: "reached end of file here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_attribute_value(&mut self, start: usize) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedQuotedValue,
            msg: "this attribute value was never closed".into(),
            location: Span::new(start, start + 1),
            labels: vec![
                Label {
                    span: Span::new(start, start + 1),
                    msg: "attribute value starts here".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: self.src.eof(),
                    msg: "reached end of file here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_expected_close_tag(&mut self, name: &str) {
        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedToken,
            msg: "expected closing tag".into(),
            location: Span::new(self.pos, self.pos),
            labels: vec![Label {
                span: Span::new(self.pos, self.pos),
                msg: format!("expected `</{name}>` here"),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![],
        });
    }

    pub fn emit_expected_close_control_block(&mut self, name: &str) {
        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedToken,
            msg: "expected control block closing".into(),
            location: Span::new(self.pos, self.pos),
            labels: vec![Label {
                span: Span::new(self.pos, self.pos),
                msg: format!("expected `{{/{name}}}` here"),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_comment(&mut self, comment_start: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedComment,
            msg: "this comment was never closed".into(),
            location: comment_start,
            labels: vec![
                Label {
                    span: comment_start,
                    msg: "comment starts here".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: self.src.eof(),
                    msg: "reached end of file here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_control_header(
        &mut self,
        control_start: Span,
        control: &'static str,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedControlHeader,
            msg: format!("expected end of `{control}` block header"),
            location: control_start,
            labels: vec![
                Label {
                    span: control_start,
                    msg: format!("`{control}` block starts here"),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: self.src.eof(),
                    msg: "reached end of file here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_mismatched_control(
        &mut self,
        open: &SpannedString,
        close: &SpannedString,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::MismatchedControl,
            msg: "mismatched closing block".into(),
            location: close.span,
            labels: vec![
                Label {
                    span: close.span,
                    msg: "closing block does not match".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: open.span,
                    msg: format!("block starts here"),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_case_after_else(
        &mut self,
        else_start: Span,
        case_start: usize,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        let case = Span::new(case_start, self.pos);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedControlEnd,
            msg: "expected end of control block after `else`".into(),
            location: case,
            labels: vec![
                Label {
                    span: case,
                    msg: "unexpected control case".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: else_start,
                    msg: "`else` block starts here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unknown_control_case(
        &mut self,
        case_start: usize,
        expected: &[&'static str],
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        let case = Span::new(case_start, self.pos);

        let mut expected_string = String::new();

        for (i, &item) in expected.iter().enumerate() {
            expected_string += &format!("`{item}`");
            if i == expected.len() - 2 {
                expected_string += " or ";
            } else if i == expected.len() - 1 {
                expected_string += " ";
            } else {
                expected_string += ", "
            }
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnknownControlCase,
            msg: "unknown control case".into(),
            location: case,
            labels: vec![Label {
                span: case,
                msg: "unknown control case".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![format!("expected {expected_string}")],
        });
    }

    pub fn emit_unexpected_control_expression(
        &mut self,
        case_start: Span,
        expr: Span,
        close: Span,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnexpectedControlExpression,
            msg: "unexpected expression in `else` case".into(),
            location: expr,
            labels: vec![
                Label {
                    span: expr,
                    msg: "unexpected expression".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: case_start,
                    msg: "`else` case starts here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
                Label {
                    span: close,
                    msg: "found `}` here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_control_eof(&mut self, open: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        let name = self.src.view_span(open);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedControl,
            msg: format!("this `{name}` control block was never closed"),
            location: open,
            labels: vec![
                Label {
                    span: open,
                    msg: format!(
                        "this `{name}` control block was never closed"
                    ),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: self.src.eof(),
                    msg: "reached end of file here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_unclosed_control(
        &mut self,
        open: &SpannedString,
        close: &SpannedString,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        let name = &open.string;

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::UnclosedControl,
            msg: format!("this `{name}` control block was never closed"),
            location: open.span,
            labels: vec![
                Label {
                    span: open.span,
                    msg: format!(
                        "this `{name}` control block was never closed"
                    ),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: close.span,
                    msg: format!("{} closed here", close.string),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_expected_each_in(&mut self, ident: Span) {
        if self.reached_fatal_eof() {
            return;
        }

        let expected = Span::new(ident.end, ident.end);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedToken,
            msg: format!("expected `in` after `{}`", self.src.view_span(ident)),
            location: expected,
            labels: vec![
                Label {
                    span: expected,
                    msg: "expected `in` here".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: ident,
                    msg: "iteration context starts here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_expected_control_expression(
        &mut self,
        open: Span,
        block_name: &'static str,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        let expected = Span::new(self.pos, self.pos);

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::ExpectedToken,
            msg: "expected expression".into(),
            location: expected,
            labels: vec![
                Label {
                    span: expected,
                    msg: "expected expression here".into(),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
                Label {
                    span: open,
                    msg: format!("`{block_name}` block starts here"),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        });
    }

    pub fn emit_multiple_guest_tags(
        &mut self,
        first_guest_open: Span,
        second_guest_open: Span,
        guest_name: &'static str,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::MultipleGuestTags,
            msg: format!("modules can only have one <{guest_name}> tag"),
            location: second_guest_open,
            labels: vec![
                Label {
                    span: first_guest_open,
                    msg: format!("first <{guest_name}> tag declared here"),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
                Label {
                    span: second_guest_open,
                    msg: format!("another <{guest_name}> tag declared here"),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
            ],
            notes: vec![],
        })
    }

    pub fn emit_nested_guest_tag(
        &mut self,
        guest_span: Span,
        outer_span: Span,
        guest_name: &'static str,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::NestedGuestTag,
            msg: format!(
                "<{guest_name}> tags cannot occur as children of other tags"
            ),
            location: guest_span,
            labels: vec![
                Label {
                    span: outer_span,
                    msg: "outer tag here".into(),
                    kind: LabelKind::Secondary,
                    paranthesise: false,
                },
                Label {
                    span: guest_span,
                    msg: format!("nested <{guest_name}> tag declared here"),
                    kind: LabelKind::Primary,
                    paranthesise: false,
                },
            ],
            notes: vec![format!(
                "<{guest_name}> tags must be declared at the top level"
            )],
        });
    }

    pub fn emit_preprocessor_unknown_directive(
        &mut self,
        start: usize,
        end: usize,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::PreprocessorUnknownDirective,
            msg: "unknown script directive".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "unknown script directive".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
            "script directives must be one of #command, #event, or #reactive"
                .into(),
        ],
        })
    }

    pub fn emit_preprocessor_expected_newline(
        &mut self,
        start: usize,
        end: usize,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::PreprocessorExpectedNewline,
            msg: "expected newline after script directive".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "expected newline".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
                "script directive must be followed by a newline".into(),
            ],
        })
    }

    pub fn emit_preprocessor_expected_function(
        &mut self,
        start: usize,
        end: usize,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
            severity: DiagnosticSeverity::Error,
            class: DiagnosticClass::PreprocessorExpectedFunction,
            msg: "expected function declaration".into(),
            location: Span::new(start, end),
            labels: vec![Label {
                span: Span::new(start, end),
                msg: "expected 'function'".into(),
                kind: LabelKind::Primary,
                paranthesise: false,
            }],
            notes: vec![
            "script directives can only be applied to function declarations"
                .into(),
        ],
        })
    }

    pub fn emit_preprocessor_expected_function_name(
        &mut self,
        start: usize,
        end: usize,
    ) {
        if self.reached_fatal_eof() {
            return;
        }

        self.diagnostics.push(Diagnostic {
        severity: DiagnosticSeverity::Error,
        class: DiagnosticClass::PreprocessorExpectedFunctionName,
        msg: "expected function name".into(),
        location: Span::new(start, end),
        labels: vec![Label {
            span: Span::new(start, end),
            msg: "function marked with a script directive must have a name"
                .into(),
            kind: LabelKind::Primary,
            paranthesise: false,
        }],
        notes: vec![
            "script directives can only be applied to named function declarations"
                .into(),
        ],
    })
    }

    pub fn emit_expected_tag_name_after_namespace(&mut self) {}
}
