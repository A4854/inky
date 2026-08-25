import oop from "../lib/oop";
import textHighlightRules from "./text_highlight_rules";
import text from "./text";
import gitignoreHighlightRules from "./gitignore_highlight_rules";
define("ace/mode/gitignore_highlight_rules", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text_highlight_rules"], function (require, exports, module) {
    "use strict";
    var TextHighlightRules = textHighlightRules.TextHighlightRules;
    var GitignoreHighlightRules = function () {
        this.$rules = {
            "start": [
                {
                    token: "comment",
                    regex: /^\s*#.*$/
                }, {
                    token: "keyword",
                    regex: /^\s*!.*$/
                }
            ]
        };
        this.normalizeRules();
    };
    GitignoreHighlightRules.metaData = {
        fileTypes: ['gitignore'],
        name: 'Gitignore'
    };
    oop.inherits(GitignoreHighlightRules, TextHighlightRules);
});
define("ace/mode/gitignore", ["require", "exports", "module", "ace/lib/oop", "ace/mode/text", "ace/mode/gitignore_highlight_rules"], function (require, exports, module) {
    "use strict";
    var oop = oop;
    var TextMode = text.Mode;
    var GitignoreHighlightRules = gitignoreHighlightRules.GitignoreHighlightRules;
    var Mode = function () {
        this.HighlightRules = GitignoreHighlightRules;
        this.$behaviour = this.$defaultBehaviour;
    };
    oop.inherits(Mode, TextMode);
    (function () {
        this.lineCommentStart = "#";
        this.$id = "ace/mode/gitignore";
    }).call(Mode.prototype);
});
export { GitignoreHighlightRules };
export { Mode };
