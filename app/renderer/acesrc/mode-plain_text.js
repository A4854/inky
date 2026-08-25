import oop from "../lib/oop";
import text from "./text";
import textHighlightRules from "./text_highlight_rules";
import behaviour from "./behaviour";
define("ace/mode/plain_text", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/text_highlight_rules", "ace/mode/behaviour"], function (require, exports, module) {
    "use strict";
    var TextMode = text.Mode;
    var TextHighlightRules = textHighlightRules.TextHighlightRules;
    var Behaviour = behaviour.Behaviour;
    var Mode = function () {
        this.HighlightRules = TextHighlightRules;
        this.$behaviour = new Behaviour();
    };
    oop.inherits(Mode, TextMode);
    (function () {
        this.type = "text";
        this.getNextLineIndent = function (state, line, tab) {
            return '';
        };
        this.$id = "ace/mode/plain_text";
    }).call(Mode.prototype);
});
export { Mode };
