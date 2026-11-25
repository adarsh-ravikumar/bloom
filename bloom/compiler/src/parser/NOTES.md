# Parser

This document holds the engieering notes specific to this implementation. It does not contain specifications or other formalizations so as to guide other implementations. The goal of this document is to aid in clarity during development, and is intended purely as a guide over the specifics of this particular implementation. Therefore, use of terms like "newline" are NOT to be considered to abide to the strict definitions of standards.

## 1. Notes on syntax

This section is NOT the formal grammar definition, but instead an overview of all the control paths that the parser might take. Specific diagnostic measures are NOT discussed here, and are instead deferred to the `Diagnostics` section.

Wherever the parse expects to parse a guest source, it simply marks the boundaries and stores the source, which will later be worked on by the appropriate parser. The bloom parser itself does NOT understand any guest syntax.

Herein, the term "syntax" is used losely, refering to an informal, illustrative definition.

Herein, the terms "context" and "contextual" are used to talk about what the parser should interpret the encountered symbol as. Contexts are representative of the parser state and are implicit. This implmenetation of the bloom parser is NOT an explicit state machine, but instead is a handwritten recursive descent parser with predictive parsing and some adhoc lookahead.

- Textual context: This is the parser's default context. Any source that the parser finds is by default considered to be in the textual context, unless if a particular path implies otherwise.

- Tag definition context: The parser "switches" to this context by entering a path that parses a tag definition, delimited by `<` and `>`.

- Control definition context: The parser "switches" to this context by entering a path that parses a control definition, with the statring delimiter being `{#`, `{:` or `{/`, and the closing delimiter being `}`

- Expression context: The parser "switches" to this context by entering a path that parses an expression, delimited by `{` and `}`

### 1.1 Fragment

A fragment is an array of FragmentNodes. These are nodes that can occur in the template. There are three types.

#### 1.2 Parts

Parts comprises of either text or expression that occurs in the context of textual content.

##### 1.2.1 Text

Text is any string of unicode characters that appear in a textual context.

##### 1.2.2 Expression

Expressions are TS expressions that occur between the `{` and `}` delimiters in a textual context. All source between the delimiters are considered to be in the expression context, and are hence handled by the TS parser.

#### 1.3 Tag

Tags are the fundamental building blocks of UI in bloom. Tags are used to define structure and layout within a widget, panel or likewise. Tag definitions begin upon encountering a `<` in a textual context. This effectively makes the parser hence construct a tag.

Note (bound to this section):

- Although the "name" is comprised of two parts, `namespace` and a `name` (read below), the term "name" refers to the ENTIRE string between the specified delimiters. For example, if the tag is opened with the name `namespace:name`, the term "name" does NOT talk about the `name` within the string, but instead the entire string itself, unless explicitly stated otherwise.

- Whitespace can be **zero** or more space, tab or newline characters.

##### 1.3.1 Tag openning

The name of a tag is all the characters that occur between `<` and a whitespace.

###### 1.3.1.1 Tag Name

Names of a tag can be in one of the following forms:

1. Namespace and name definition
`<namespace:name ...` syntax allows you to invoke a tag within a specific namespace

2. Namespace-implicit definition
`<:name ...` syntax allows you to invoke a tag with the namespace implicitly inferred to be `platform`

3. Namespace-elided definition
`<name ...` syntax allows you to invoke a tag that has NO namespace.

4. Name-elided definition
`<namespace ...` syntax is a special case, allowing (currently) only for the namespace `slot` to be used.

5. Name-implicit definition (invalid)
`<namespace:` is NOT valid syntax, and invokes a syntax error.

###### 1.3.1.2 Attributes

Following the whitespace that delimits the name, the syntax allows for zero or more attribute definitions. Attributes can be defined in one of the following forms:

1. Regular attribute
`name = <VALUE>` syntax refers to a simple assignment to an attribute defined by the invoked tag.

2. Boolean attribute
`name` syntax sets the value of an attribute `name` to true, and is hence equivalent to `name = {true}`

3. State binding attribute
`from:to (= <VALUE>)?` syntax allows binding some attribute `from` defined by the invoked tag, to a binding variable `to` in the context of the current module.

4. Event binding attribute
`on:name (= <VALUE>)?` syntax allows binding to the event `name` defined by the invoked tag.

5. Name-implicit expression only attribute.
`{name}` syntax in the attribute list (not to be confused with a possible `<VALUE>`) is equivalent to `name = {name}`, where `name` referes to a symbol in the current module AND an attribute defined by the invoked tag

`<VALUE>` refers to the explicit attribute value. The attribute value may be parts OR an expression.

The attribute list ends upon encountering either a `>` OR a `/>`.

- `>` makes a fragment of the source text from the opening of the tag, until the closing of the same, the child of the hence opened tag.

- `/>` means the tag is a self-closing tag, and is hence closed.

##### 1.3.2 Tag closing

The closing tag starts when a `/` is encountered right after entering the tag definition context. The closing tag, just like the opening counterpart, takes all the characters that occur from right after the `/` up to a whitespace as the name. For some tag to be considered closed by this closing tag, the names must be a match. No symbols are expected between the whitespace(s) and the `>` that marks the ending of the closing tag.

#### 1.4 Control

Control blocks allow conditional or iterative UI that are reactive. Control block defintions begin with either `{#`, `{:` or `{/`.

- `{#` opens a new control block
- `{:` adds a case to the parent control block
- `{/` closes a control block

Two control blocks are supported by bloom. Conditional (if-elif-else) and Each blocks.

##### 1.4.1 Conditional Block

The conditional block is opened with `{#if`. All characters from the whitespace(required) after `if` up to the matching `}` is taken as the conditional expression to be evaluated. This expression is taken to be TS source code, and is hence handled by the TS parser.

This block supports the cases `{:elif` and `{:else`. These are optional.

`{:elif`s can be used to define alternate paths that maybe tested if the preceeding path fails.

`{:else` can be used to define the default path that may execute if the preceeding paths fail.

No cases are allowed after an `{:else` and only one `{:else` is allowed. Between the `{#if` and the optional `{:else` OR the closing of the block itself, any number of `{:elif` can be inserted.

The condition block is closed with `{/if}`.

All content between the start of a case (including the first `{#if`) up to the starting of the next case definition or the closing `{/if}`, whichever comes first, is a fragment that maybe rendered upon the success of the condition AND the failure of all preceeding cases (if any).

##### 1.4.2 Each Block

The each block is opened with `{#each`.

The syntax for opening an each block may be `{#each item in items}` or `{#each item {key} in items}`.

`item` is the context variable whose lifetime is bound to the each block. `key` and `items` may be TS expressions and are hence handled by the TS parser.

The each block takes only one (optional)`{:else` case. This path is executed if the iterable `items` has 0 length.

---

## 2. Notes on implementation

The source code itself contains inline-documentation and comments explaining nontrivial strategies, invariants, etc. However, this section aims to collect all of them into a continuous read.

This section is intended to be read along side the code, following the marked notes in the source code itself.

This section contains notes only on the happy-path. For diagnostics, refer section 3.

### 2.1 Cursor behavior

#### pos

The parser stores a `pos` usize which is ALWAYS the index of the first UNREAD byte. Conventionally, the first unread byte IS the current byte. The byte is considered read only after `consume` consumes it.

#### 2.1.1 consume (by: usize)

This method increments `pos` by `by`.

#### 2.1.2 peek (by: usize)

This method returns the byte at index `pos + by`. Current byte is hence retrieved by `peek(0)`. Byte `0` is returned upon reaching EOF.

#### 2.1.3 restore (to: usize)

This method sets `pos` to `to`, after ensuring that it is less than or equal to `pos` itself.

#### 2.1.4 consume_whitespace ()

This method consumes all whitespace characters, i.e ` ` (space), `\t` (tab), `\n` (newline) until a non-whitespace character is encountered, at which point, the method returns, NOT consuming the non-whitespace character.

#### 2.1.5 `synchrnoize (set: &[&'static str])`

This method advances the parser until either we encounter an item in the set, or we hit EOF.

**2.1.5.1** If the method consumes an item in the set, we restore the position to the start index of where we found the byte, leaving the sync boundary untouched.

Although the implementation itself has an asymptotic worst case of `O(n * m * l) [n = length of source, m = number of sets, l = length of longest set]`, the parser uses sync sets that are at the most a few bytes (< 10) long, and hence the `eat` portion of the loop reduces down to O(1), giving an O(n) in practice.

### 2.2 parse_fragment (expected_end: &[FragmentEnd])

This is the "heart" of the entire parser. This method is responsible for lookahead, and hence dispatching the appropriate methods.

> Read 2.5 and 2.6 to learn more about tag and control parsing respectively. Although these begin in the fragment parser, they are documented in their own sections.

- **2.2.1** All textual elements (text and expressions) found in the textual context are collected into a `parts` array, and is pushed as one node upon encountering the beginning of either a tag definition or a control definition.

- **2.2.2** When encountering a tag close, control close or a control case, the method first checks if it is in the `expected_end` list. If it is, then this method returns whatever fragment has been built so far. Else, one of `handle_stray_closing_tag`, `handle_stray_closing_control_block` or `handle_stray_control_case`, whichever is appropriate, is called. The `expected_end` mechanism hence allows for the caller to parse their own end tag, instead of the `parse_fragment` method handling it for them.

- **2.2.3** After parsing the opening of a tag, `parse_guest_tag` is dispatched if the name of the tag is `script` or `style`. Else, we simply parse the rest of the tag by dispatching the `parse_tag` method.

- The accumulated parts are flushed upon reaching EOF

### 2.3 parse_text (delim: &[u8])

**2.3.1** Consumes all bytes up to and excluding the `delim` byte.

Returns `None` if the text is empty, and `Some(String)` otherwise

**2.3.2** Text is deemed empty if it is only whitespaces. This avoids creating unnecessary text blocks in the parts for newlines and spaces

### 2.4 identify_guest_boundary (delim: &str)

This method has the only goal of correctly identifying where the guest source ends.

A naive scan of the delimiter may terminate the scan prematurely.

Say, the delimiter is `}`. The guest languages (JS/TS and CSS) allow for `{` and `}` characters, as well as strings, and comments.

An encounter of `}` can be deemed the delimiter only if it is NOT a part of the guest source itself, in that it isn't closing a `{` opened in the source, OR used inside a comment OR used inside a string.

**2.4.1** The implementation  specifically opts for a _count based resolution mechanism_ instead of the typical stack approach to bracket-matching. It tracks bracket depth, and NOT bracket type. This is less of an engineering optimization decision and more so a philosophical one. Of course, the `identify_guest_boundary` method itself can be a "good samaritan" and report mismatching brackets. But, since the responsibility of parsing and verifying the correctness of the guest source is already defered, it doesn't make sense for the bloom parser to worry about guest source correctness. A source like `{)` in either of the currently supported languages is a malformed one, but we may confidently infer the `{` to be closed, as the `{` has been very intelligently closed with a `)`. Hence, if we encounter a `}` right after this beautiful decission by our pragmatic programmer, we may conclude that THAT `}` is the delimiter, and mark the guest boundary there. Since `{)` is incorrect and the compiler will panic and emit a diagnostic in the later stage, we needn't worry about correctness. It is possible that if there exists any guest source after the hypothetical `{)}`, it will be considered bloom source and most probably produce a lot of errors. I feel treating the programmer with a mountain of bloom errors as a result of bracket mismatch, is unmistakably funny. If anybody ever wants to contribute to the project, and decide that this is "unprofessional", be my guest in refactoring this "feature" :)

### 2.5 `parse_ident (delim: &[u8])`

All bytes until a whitespace or a byte from the delim set is met, are consumed. The delimiter is left untouched. Enforces that the first character is a letter, '_' or '$', and that the following string only contains letters, numbers, '$' and '_'.

### 2.6 Parsing Tags

The fragment parser, upon encountering `<` (with the following byte NOT being `/`) will call the `parse_open_tag` method.

**2.6.0.1** After parsing the opening tag, we register the tag name as a dependency. This is done during parsing itself to avoid the need for a separate pass on the AST just to track dependencies.

#### 2.6.1 parse_open_tag ()

- The parse open tag method parses the tag name by calling the `parse_tag_name` method.

- **2.6.1.1** We then record the length of the diagnostics stack, before calling the `parse_attributes` method. This is done, because `parse_attributes` looks for a `>` or a `/` as the delimiter. If either is found, the method returns. But, if the parser runs all the way to EOF, then it is possible that some of the errors that may have been emitted during `parse_attributes` are nonsensical, as the real underlying error is the lack of `>` or `/>` to establish the boundary of the open-tag. We clear out all the diagnostics to the saved restore point, and emit an "expected open tag end" error.

#### 2.6.2 parse_tag_name ()

This method parses and returns the tag name. Refer **1.3.1.1**

#### 2.6.3 parse_attributes ()

This method parses and returns the attribute list. Refer **1.3.1.2**

#### 2.6.4 parse_close_tag()

This method parses and returns the close tag. Refer **1.3.2**

### 2.7 Parsing Controls

# 3. Diagnostics
