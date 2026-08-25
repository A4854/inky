import oop from "./lib/oop";
import eventEmitter from "./lib/event_emitter";
import applyDelta$0 from "./apply_delta";
import range from "./range";
import anchor from "./anchor";
import range$0 from "../range";
import document from "../document";
import lang from "../lib/lang";
import oop from "../lib/oop";
import mirror from "../worker/mirror";
import saxparser from "./html/saxparser";
"no use strict";
;
(function (window) {
    if (typeof window.window != "undefined" && window.document)
        return;
    if (window.require && window.define)
        return;
    if (!window.console) {
        window.console = function () {
            var msgs = Array.prototype.slice.call(arguments, 0);
            postMessage({ type: "log", data: msgs });
        };
        window.console.error =
            window.console.warn =
                window.console.log =
                    window.console.trace = window.console;
    }
    window.window = window;
    window.ace = window;
    window.onerror = function (message, file, line, col, err) {
        postMessage({ type: "error", data: {
                message: message,
                data: err.data,
                file: file,
                line: line,
                col: col,
                stack: err.stack
            } });
    };
    window.normalizeModule = function (parentId, moduleName) {
        // normalize plugin requires
        if (moduleName.indexOf("!") !== -1) {
            var chunks = moduleName.split("!");
            return window.normalizeModule(parentId, chunks[0]) + "!" + window.normalizeModule(parentId, chunks[1]);
        }
        // normalize relative requires
        if (moduleName.charAt(0) == ".") {
            var base = parentId.split("/").slice(0, -1).join("/");
            moduleName = (base ? base + "/" : "") + moduleName;
            while (moduleName.indexOf(".") !== -1 && previous != moduleName) {
                var previous = moduleName;
                moduleName = moduleName.replace(/^\.\//, "").replace(/\/\.\//, "/").replace(/[^\/]+\/\.\.\//, "");
            }
        }
        return moduleName;
    };
    window.require = function require(parentId, id) {
        if (!id) {
            id = parentId;
            parentId = null;
        }
        if (!id.charAt)
            throw new Error("worker.js require() accepts only (parentId, id) as arguments");
        id = window.normalizeModule(parentId, id);
        var module = window.require.modules[id];
        if (module) {
            if (!module.initialized) {
                module.initialized = true;
                module.exports = module.factory().exports;
            }
            return module.exports;
        }
        if (!window.require.tlns)
            return console.log("unable to load " + id);
        var path = resolveModuleId(id, window.require.tlns);
        if (path.slice(-3) != ".js")
            path += ".js";
        window.require.id = id;
        window.require.modules[id] = {}; // prevent infinite loop on broken modules
        importScripts(path);
        return window.require(parentId, id);
    };
    function resolveModuleId(id, paths) {
        var testPath = id, tail = "";
        while (testPath) {
            var alias = paths[testPath];
            if (typeof alias == "string") {
                return alias + tail;
            }
            else if (alias) {
                return alias.location.replace(/\/*$/, "/") + (tail || alias.main || alias.name);
            }
            else if (alias === false) {
                return "";
            }
            var i = testPath.lastIndexOf("/");
            if (i === -1)
                break;
            tail = testPath.substr(i) + tail;
            testPath = testPath.slice(0, i);
        }
        return id;
    }
    window.require.modules = {};
    window.require.tlns = {};
    window.define = function (id, deps, factory) {
        if (arguments.length == 2) {
            factory = deps;
            if (typeof id != "string") {
                deps = id;
                id = window.require.id;
            }
        }
        else if (arguments.length == 1) {
            factory = id;
            deps = [];
            id = window.require.id;
        }
        if (typeof factory != "function") {
            window.require.modules[id] = {
                exports: factory,
                initialized: true
            };
            return;
        }
        if (!deps.length)
            // If there is no dependencies, we inject "require", "exports" and
            // "module" as dependencies, to provide CommonJS compatibility.
            deps = ["require", "exports", "module"];
        var req = function (childId) {
            return window.require(id, childId);
        };
        window.require.modules[id] = {
            exports: {},
            factory: function () {
                var module = this;
                var returnExports = factory.apply(this, deps.map(function (dep) {
                    switch (dep) {
                        // Because "require", "exports" and "module" aren't actual
                        // dependencies, we must handle them seperately.
                        case "require": return req;
                        case "exports": return module.exports;
                        case "module": return module;
                        // But for all other dependencies, we can just go ahead and
                        // require them.
                        default: return req(dep);
                    }
                }));
                if (returnExports)
                    module.exports = returnExports;
                return module;
            }
        };
    };
    window.define.amd = {};
    require.tlns = {};
    window.initBaseUrls = function initBaseUrls(topLevelNamespaces) {
        for (var i in topLevelNamespaces)
            require.tlns[i] = topLevelNamespaces[i];
    };
    window.initSender = function initSender() {
        var EventEmitter = window.require("ace/lib/event_emitter").EventEmitter;
        var oop = window.require("ace/lib/oop");
        var Sender = function () { };
        (function () {
            oop.implement(this, EventEmitter);
            this.callback = function (data, callbackId) {
                postMessage({
                    type: "call",
                    id: callbackId,
                    data: data
                });
            };
            this.emit = function (name, data) {
                postMessage({
                    type: "event",
                    name: name,
                    data: data
                });
            };
        }).call(Sender.prototype);
        return new Sender();
    };
    var main = window.main = null;
    var sender = window.sender = null;
    window.onmessage = function (e) {
        var msg = e.data;
        if (msg.event && sender) {
            sender._signal(msg.event, msg.data);
        }
        else if (msg.command) {
            if (main[msg.command])
                main[msg.command].apply(main, msg.args);
            else if (window[msg.command])
                window[msg.command].apply(window, msg.args);
            else
                throw new Error("Unknown command:" + msg.command);
        }
        else if (msg.init) {
            window.initBaseUrls(msg.tlns);
            require("ace/lib/es5-shim");
            sender = window.sender = window.initSender();
            var clazz = require(msg.module)[msg.classname];
            main = window.main = new clazz(sender);
        }
    };
})(this);
define("ace/lib/oop", ["require", "exports", "module"], function (require, exports, module) {
    "use strict";
});
define("ace/lib/lang", ["require", "exports", "module"], function (require, exports, module) {
    "use strict";
    var trimBeginRegexp = /^\s\s*/;
    var trimEndRegexp = /\s\s*$/;
});
define("ace/range", ["require", "exports", "module"], function (require, exports, module) {
    "use strict";
    var comparePoints = function (p1, p2) {
        return p1.row - p2.row || p1.column - p2.column;
    };
    var Range = function (startRow, startColumn, endRow, endColumn) {
        this.start = {
            row: startRow,
            column: startColumn
        };
        this.end = {
            row: endRow,
            column: endColumn
        };
    };
    (function () {
        this.isEqual = function (range) {
            return this.start.row === range.start.row &&
                this.end.row === range.end.row &&
                this.start.column === range.start.column &&
                this.end.column === range.end.column;
        };
        this.toString = function () {
            return ("Range: [" + this.start.row + "/" + this.start.column +
                "] -> [" + this.end.row + "/" + this.end.column + "]");
        };
        this.contains = function (row, column) {
            return this.compare(row, column) == 0;
        };
        this.compareRange = function (range) {
            var cmp, end = range.end, start = range.start;
            cmp = this.compare(end.row, end.column);
            if (cmp == 1) {
                cmp = this.compare(start.row, start.column);
                if (cmp == 1) {
                    return 2;
                }
                else if (cmp == 0) {
                    return 1;
                }
                else {
                    return 0;
                }
            }
            else if (cmp == -1) {
                return -2;
            }
            else {
                cmp = this.compare(start.row, start.column);
                if (cmp == -1) {
                    return -1;
                }
                else if (cmp == 1) {
                    return 42;
                }
                else {
                    return 0;
                }
            }
        };
        this.comparePoint = function (p) {
            return this.compare(p.row, p.column);
        };
        this.containsRange = function (range) {
            return this.comparePoint(range.start) == 0 && this.comparePoint(range.end) == 0;
        };
        this.intersects = function (range) {
            var cmp = this.compareRange(range);
            return (cmp == -1 || cmp == 0 || cmp == 1);
        };
        this.isEnd = function (row, column) {
            return this.end.row == row && this.end.column == column;
        };
        this.isStart = function (row, column) {
            return this.start.row == row && this.start.column == column;
        };
        this.setStart = function (row, column) {
            if (typeof row == "object") {
                this.start.column = row.column;
                this.start.row = row.row;
            }
            else {
                this.start.row = row;
                this.start.column = column;
            }
        };
        this.setEnd = function (row, column) {
            if (typeof row == "object") {
                this.end.column = row.column;
                this.end.row = row.row;
            }
            else {
                this.end.row = row;
                this.end.column = column;
            }
        };
        this.inside = function (row, column) {
            if (this.compare(row, column) == 0) {
                if (this.isEnd(row, column) || this.isStart(row, column)) {
                    return false;
                }
                else {
                    return true;
                }
            }
            return false;
        };
        this.insideStart = function (row, column) {
            if (this.compare(row, column) == 0) {
                if (this.isEnd(row, column)) {
                    return false;
                }
                else {
                    return true;
                }
            }
            return false;
        };
        this.insideEnd = function (row, column) {
            if (this.compare(row, column) == 0) {
                if (this.isStart(row, column)) {
                    return false;
                }
                else {
                    return true;
                }
            }
            return false;
        };
        this.compare = function (row, column) {
            if (!this.isMultiLine()) {
                if (row === this.start.row) {
                    return column < this.start.column ? -1 : (column > this.end.column ? 1 : 0);
                }
            }
            if (row < this.start.row)
                return -1;
            if (row > this.end.row)
                return 1;
            if (this.start.row === row)
                return column >= this.start.column ? 0 : -1;
            if (this.end.row === row)
                return column <= this.end.column ? 0 : 1;
            return 0;
        };
        this.compareStart = function (row, column) {
            if (this.start.row == row && this.start.column == column) {
                return -1;
            }
            else {
                return this.compare(row, column);
            }
        };
        this.compareEnd = function (row, column) {
            if (this.end.row == row && this.end.column == column) {
                return 1;
            }
            else {
                return this.compare(row, column);
            }
        };
        this.compareInside = function (row, column) {
            if (this.end.row == row && this.end.column == column) {
                return 1;
            }
            else if (this.start.row == row && this.start.column == column) {
                return -1;
            }
            else {
                return this.compare(row, column);
            }
        };
        this.clipRows = function (firstRow, lastRow) {
            if (this.end.row > lastRow)
                var end = { row: lastRow + 1, column: 0 };
            else if (this.end.row < firstRow)
                var end = { row: firstRow, column: 0 };
            if (this.start.row > lastRow)
                var start = { row: lastRow + 1, column: 0 };
            else if (this.start.row < firstRow)
                var start = { row: firstRow, column: 0 };
            return Range.fromPoints(start || this.start, end || this.end);
        };
        this.extend = function (row, column) {
            var cmp = this.compare(row, column);
            if (cmp == 0)
                return this;
            else if (cmp == -1)
                var start = { row: row, column: column };
            else
                var end = { row: row, column: column };
            return Range.fromPoints(start || this.start, end || this.end);
        };
        this.isEmpty = function () {
            return (this.start.row === this.end.row && this.start.column === this.end.column);
        };
        this.isMultiLine = function () {
            return (this.start.row !== this.end.row);
        };
        this.clone = function () {
            return Range.fromPoints(this.start, this.end);
        };
        this.collapseRows = function () {
            if (this.end.column == 0)
                return new Range(this.start.row, 0, Math.max(this.start.row, this.end.row - 1), 0);
            else
                return new Range(this.start.row, 0, this.end.row, 0);
        };
        this.toScreenRange = function (session) {
            var screenPosStart = session.documentToScreenPosition(this.start);
            var screenPosEnd = session.documentToScreenPosition(this.end);
            return new Range(screenPosStart.row, screenPosStart.column, screenPosEnd.row, screenPosEnd.column);
        };
        this.moveBy = function (row, column) {
            this.start.row += row;
            this.start.column += column;
            this.end.row += row;
            this.end.column += column;
        };
    }).call(Range.prototype);
    Range.fromPoints = function (start, end) {
        return new Range(start.row, start.column, end.row, end.column);
    };
    Range.comparePoints = comparePoints;
    Range.comparePoints = function (p1, p2) {
        return p1.row - p2.row || p1.column - p2.column;
    };
});
define("ace/apply_delta", ["require", "exports", "module"], function (require, exports, module) {
    "use strict";
    function throwDeltaError(delta, errorText) {
        console.log("Invalid Delta:", delta);
        throw "Invalid Delta: " + errorText;
    }
    function positionInDocument(docLines, position) {
        return position.row >= 0 && position.row < docLines.length &&
            position.column >= 0 && position.column <= docLines[position.row].length;
    }
    function validateDelta(docLines, delta) {
        if (delta.action != "insert" && delta.action != "remove")
            throwDeltaError(delta, "delta.action must be 'insert' or 'remove'");
        if (!(delta.lines instanceof Array))
            throwDeltaError(delta, "delta.lines must be an Array");
        if (!delta.start || !delta.end)
            throwDeltaError(delta, "delta.start/end must be an present");
        var start = delta.start;
        if (!positionInDocument(docLines, delta.start))
            throwDeltaError(delta, "delta.start must be contained in document");
        var end = delta.end;
        if (delta.action == "remove" && !positionInDocument(docLines, end))
            throwDeltaError(delta, "delta.end must contained in document for 'remove' actions");
        var numRangeRows = end.row - start.row;
        var numRangeLastLineChars = (end.column - (numRangeRows == 0 ? start.column : 0));
        if (numRangeRows != delta.lines.length - 1 || delta.lines[numRangeRows].length != numRangeLastLineChars)
            throwDeltaError(delta, "delta.range must match delta lines");
    }
});
define("ace/lib/event_emitter", ["require", "exports", "module"], function (require, exports, module) {
    "use strict";
    var EventEmitter = {};
    var stopPropagation = function () { this.propagationStopped = true; };
    var preventDefault = function () { this.defaultPrevented = true; };
    EventEmitter._emit =
        EventEmitter._dispatchEvent = function (eventName, e) {
            this._eventRegistry || (this._eventRegistry = {});
            this._defaultHandlers || (this._defaultHandlers = {});
            var listeners = this._eventRegistry[eventName] || [];
            var defaultHandler = this._defaultHandlers[eventName];
            if (!listeners.length && !defaultHandler)
                return;
            if (typeof e != "object" || !e)
                e = {};
            if (!e.type)
                e.type = eventName;
            if (!e.stopPropagation)
                e.stopPropagation = stopPropagation;
            if (!e.preventDefault)
                e.preventDefault = preventDefault;
            listeners = listeners.slice();
            for (var i = 0; i < listeners.length; i++) {
                listeners[i](e, this);
                if (e.propagationStopped)
                    break;
            }
            if (defaultHandler && !e.defaultPrevented)
                return defaultHandler(e, this);
        };
    EventEmitter._signal = function (eventName, e) {
        var listeners = (this._eventRegistry || {})[eventName];
        if (!listeners)
            return;
        listeners = listeners.slice();
        for (var i = 0; i < listeners.length; i++)
            listeners[i](e, this);
    };
    EventEmitter.once = function (eventName, callback) {
        var _self = this;
        callback && this.addEventListener(eventName, function newCallback() {
            _self.removeEventListener(eventName, newCallback);
            callback.apply(null, arguments);
        });
    };
    EventEmitter.setDefaultHandler = function (eventName, callback) {
        var handlers = this._defaultHandlers;
        if (!handlers)
            handlers = this._defaultHandlers = { _disabled_: {} };
        if (handlers[eventName]) {
            var old = handlers[eventName];
            var disabled = handlers._disabled_[eventName];
            if (!disabled)
                handlers._disabled_[eventName] = disabled = [];
            disabled.push(old);
            var i = disabled.indexOf(callback);
            if (i != -1)
                disabled.splice(i, 1);
        }
        handlers[eventName] = callback;
    };
    EventEmitter.removeDefaultHandler = function (eventName, callback) {
        var handlers = this._defaultHandlers;
        if (!handlers)
            return;
        var disabled = handlers._disabled_[eventName];
        if (handlers[eventName] == callback) {
            var old = handlers[eventName];
            if (disabled)
                this.setDefaultHandler(eventName, disabled.pop());
        }
        else if (disabled) {
            var i = disabled.indexOf(callback);
            if (i != -1)
                disabled.splice(i, 1);
        }
    };
    EventEmitter.on =
        EventEmitter.addEventListener = function (eventName, callback, capturing) {
            this._eventRegistry = this._eventRegistry || {};
            var listeners = this._eventRegistry[eventName];
            if (!listeners)
                listeners = this._eventRegistry[eventName] = [];
            if (listeners.indexOf(callback) == -1)
                listeners[capturing ? "unshift" : "push"](callback);
            return callback;
        };
    EventEmitter.off =
        EventEmitter.removeListener =
            EventEmitter.removeEventListener = function (eventName, callback) {
                this._eventRegistry = this._eventRegistry || {};
                var listeners = this._eventRegistry[eventName];
                if (!listeners)
                    return;
                var index = listeners.indexOf(callback);
                if (index !== -1)
                    listeners.splice(index, 1);
            };
    EventEmitter.removeAllListeners = function (eventName) {
        if (this._eventRegistry)
            this._eventRegistry[eventName] = [];
    };
});
define("ace/anchor", ["require", "exports", "module", "ace/lib/oop", "ace/lib/event_emitter"], function (require, exports, module) {
    "use strict";
    var EventEmitter = eventEmitter.EventEmitter;
    var Anchor = function (doc, row, column) {
        this.$onChange = this.onChange.bind(this);
        this.attach(doc);
        if (typeof column == "undefined")
            this.setPosition(row.row, row.column);
        else
            this.setPosition(row, column);
    };
    (function () {
        oop.implement(this, EventEmitter);
        this.getPosition = function () {
            return this.$clipPositionToDocument(this.row, this.column);
        };
        this.getDocument = function () {
            return this.document;
        };
        this.$insertRight = false;
        this.onChange = function (delta) {
            if (delta.start.row == delta.end.row && delta.start.row != this.row)
                return;
            if (delta.start.row > this.row)
                return;
            var point = $getTransformedPoint(delta, { row: this.row, column: this.column }, this.$insertRight);
            this.setPosition(point.row, point.column, true);
        };
        function $pointsInOrder(point1, point2, equalPointsInOrder) {
            var bColIsAfter = equalPointsInOrder ? point1.column <= point2.column : point1.column < point2.column;
            return (point1.row < point2.row) || (point1.row == point2.row && bColIsAfter);
        }
        function $getTransformedPoint(delta, point, moveIfEqual) {
            var deltaIsInsert = delta.action == "insert";
            var deltaRowShift = (deltaIsInsert ? 1 : -1) * (delta.end.row - delta.start.row);
            var deltaColShift = (deltaIsInsert ? 1 : -1) * (delta.end.column - delta.start.column);
            var deltaStart = delta.start;
            var deltaEnd = deltaIsInsert ? deltaStart : delta.end; // Collapse insert range.
            if ($pointsInOrder(point, deltaStart, moveIfEqual)) {
                return {
                    row: point.row,
                    column: point.column
                };
            }
            if ($pointsInOrder(deltaEnd, point, !moveIfEqual)) {
                return {
                    row: point.row + deltaRowShift,
                    column: point.column + (point.row == deltaEnd.row ? deltaColShift : 0)
                };
            }
            return {
                row: deltaStart.row,
                column: deltaStart.column
            };
        }
        this.setPosition = function (row, column, noClip) {
            var pos;
            if (noClip) {
                pos = {
                    row: row,
                    column: column
                };
            }
            else {
                pos = this.$clipPositionToDocument(row, column);
            }
            if (this.row == pos.row && this.column == pos.column)
                return;
            var old = {
                row: this.row,
                column: this.column
            };
            this.row = pos.row;
            this.column = pos.column;
            this._signal("change", {
                old: old,
                value: pos
            });
        };
        this.detach = function () {
            this.document.removeEventListener("change", this.$onChange);
        };
        this.attach = function (doc) {
            this.document = doc || this.document;
            this.document.on("change", this.$onChange);
        };
        this.$clipPositionToDocument = function (row, column) {
            var pos = {};
            if (row >= this.document.getLength()) {
                pos.row = Math.max(0, this.document.getLength() - 1);
                pos.column = this.document.getLine(pos.row).length;
            }
            else if (row < 0) {
                pos.row = 0;
                pos.column = 0;
            }
            else {
                pos.row = row;
                pos.column = Math.min(this.document.getLine(pos.row).length, Math.max(0, column));
            }
            if (column < 0)
                pos.column = 0;
            return pos;
        };
    }).call(Anchor.prototype);
});
define("ace/document", ["require", "exports", "module", "ace/lib/oop", "ace/apply_delta", "ace/lib/event_emitter", "ace/range", "ace/anchor"], function (require, exports, module) {
    "use strict";
    var oop = oop;
    var applyDelta = applyDelta$0.applyDelta;
    var EventEmitter = eventEmitter.EventEmitter;
    var Range = range.Range;
    var Anchor = anchor.Anchor;
    var Document = function (textOrLines) {
        this.$lines = [""];
        if (textOrLines.length === 0) {
            this.$lines = [""];
        }
        else if (Array.isArray(textOrLines)) {
            this.insertMergedLines({ row: 0, column: 0 }, textOrLines);
        }
        else {
            this.insert({ row: 0, column: 0 }, textOrLines);
        }
    };
    (function () {
        oop.implement(this, EventEmitter);
        this.setValue = function (text) {
            var len = this.getLength() - 1;
            this.remove(new Range(0, 0, len, this.getLine(len).length));
            this.insert({ row: 0, column: 0 }, text);
        };
        this.getValue = function () {
            return this.getAllLines().join(this.getNewLineCharacter());
        };
        this.createAnchor = function (row, column) {
            return new Anchor(this, row, column);
        };
        if ("aaa".split(/a/).length === 0) {
            this.$split = function (text) {
                return text.replace(/\r\n|\r/g, "\n").split("\n");
            };
        }
        else {
            this.$split = function (text) {
                return text.split(/\r\n|\r|\n/);
            };
        }
        this.$detectNewLine = function (text) {
            var match = text.match(/^.*?(\r\n|\r|\n)/m);
            this.$autoNewLine = match ? match[1] : "\n";
            this._signal("changeNewLineMode");
        };
        this.getNewLineCharacter = function () {
            switch (this.$newLineMode) {
                case "windows":
                    return "\r\n";
                case "unix":
                    return "\n";
                default:
                    return this.$autoNewLine || "\n";
            }
        };
        this.$autoNewLine = "";
        this.$newLineMode = "auto";
        this.setNewLineMode = function (newLineMode) {
            if (this.$newLineMode === newLineMode)
                return;
            this.$newLineMode = newLineMode;
            this._signal("changeNewLineMode");
        };
        this.getNewLineMode = function () {
            return this.$newLineMode;
        };
        this.isNewLine = function (text) {
            return (text == "\r\n" || text == "\r" || text == "\n");
        };
        this.getLine = function (row) {
            return this.$lines[row] || "";
        };
        this.getLines = function (firstRow, lastRow) {
            return this.$lines.slice(firstRow, lastRow + 1);
        };
        this.getAllLines = function () {
            return this.getLines(0, this.getLength());
        };
        this.getLength = function () {
            return this.$lines.length;
        };
        this.getTextRange = function (range) {
            return this.getLinesForRange(range).join(this.getNewLineCharacter());
        };
        this.getLinesForRange = function (range) {
            var lines;
            if (range.start.row === range.end.row) {
                lines = [this.getLine(range.start.row).substring(range.start.column, range.end.column)];
            }
            else {
                lines = this.getLines(range.start.row, range.end.row);
                lines[0] = (lines[0] || "").substring(range.start.column);
                var l = lines.length - 1;
                if (range.end.row - range.start.row == l)
                    lines[l] = lines[l].substring(0, range.end.column);
            }
            return lines;
        };
        this.insertLines = function (row, lines) {
            console.warn("Use of document.insertLines is deprecated. Use the insertFullLines method instead.");
            return this.insertFullLines(row, lines);
        };
        this.removeLines = function (firstRow, lastRow) {
            console.warn("Use of document.removeLines is deprecated. Use the removeFullLines method instead.");
            return this.removeFullLines(firstRow, lastRow);
        };
        this.insertNewLine = function (position) {
            console.warn("Use of document.insertNewLine is deprecated. Use insertMergedLines(position, ['', '']) instead.");
            return this.insertMergedLines(position, ["", ""]);
        };
        this.insert = function (position, text) {
            if (this.getLength() <= 1)
                this.$detectNewLine(text);
            return this.insertMergedLines(position, this.$split(text));
        };
        this.insertInLine = function (position, text) {
            var start = this.clippedPos(position.row, position.column);
            var end = this.pos(position.row, position.column + text.length);
            this.applyDelta({
                start: start,
                end: end,
                action: "insert",
                lines: [text]
            }, true);
            return this.clonePos(end);
        };
        this.clippedPos = function (row, column) {
            var length = this.getLength();
            if (row === undefined) {
                row = length;
            }
            else if (row < 0) {
                row = 0;
            }
            else if (row >= length) {
                row = length - 1;
                column = undefined;
            }
            var line = this.getLine(row);
            if (column == undefined)
                column = line.length;
            column = Math.min(Math.max(column, 0), line.length);
            return { row: row, column: column };
        };
        this.clonePos = function (pos) {
            return { row: pos.row, column: pos.column };
        };
        this.pos = function (row, column) {
            return { row: row, column: column };
        };
        this.$clipPosition = function (position) {
            var length = this.getLength();
            if (position.row >= length) {
                position.row = Math.max(0, length - 1);
                position.column = this.getLine(length - 1).length;
            }
            else {
                position.row = Math.max(0, position.row);
                position.column = Math.min(Math.max(position.column, 0), this.getLine(position.row).length);
            }
            return position;
        };
        this.insertFullLines = function (row, lines) {
            row = Math.min(Math.max(row, 0), this.getLength());
            var column = 0;
            if (row < this.getLength()) {
                lines = lines.concat([""]);
                column = 0;
            }
            else {
                lines = [""].concat(lines);
                row--;
                column = this.$lines[row].length;
            }
            this.insertMergedLines({ row: row, column: column }, lines);
        };
        this.insertMergedLines = function (position, lines) {
            var start = this.clippedPos(position.row, position.column);
            var end = {
                row: start.row + lines.length - 1,
                column: (lines.length == 1 ? start.column : 0) + lines[lines.length - 1].length
            };
            this.applyDelta({
                start: start,
                end: end,
                action: "insert",
                lines: lines
            });
            return this.clonePos(end);
        };
        this.remove = function (range) {
            var start = this.clippedPos(range.start.row, range.start.column);
            var end = this.clippedPos(range.end.row, range.end.column);
            this.applyDelta({
                start: start,
                end: end,
                action: "remove",
                lines: this.getLinesForRange({ start: start, end: end })
            });
            return this.clonePos(start);
        };
        this.removeInLine = function (row, startColumn, endColumn) {
            var start = this.clippedPos(row, startColumn);
            var end = this.clippedPos(row, endColumn);
            this.applyDelta({
                start: start,
                end: end,
                action: "remove",
                lines: this.getLinesForRange({ start: start, end: end })
            }, true);
            return this.clonePos(start);
        };
        this.removeFullLines = function (firstRow, lastRow) {
            firstRow = Math.min(Math.max(0, firstRow), this.getLength() - 1);
            lastRow = Math.min(Math.max(0, lastRow), this.getLength() - 1);
            var deleteFirstNewLine = lastRow == this.getLength() - 1 && firstRow > 0;
            var deleteLastNewLine = lastRow < this.getLength() - 1;
            var startRow = (deleteFirstNewLine ? firstRow - 1 : firstRow);
            var startCol = (deleteFirstNewLine ? this.getLine(startRow).length : 0);
            var endRow = (deleteLastNewLine ? lastRow + 1 : lastRow);
            var endCol = (deleteLastNewLine ? 0 : this.getLine(endRow).length);
            var range = new Range(startRow, startCol, endRow, endCol);
            var deletedLines = this.$lines.slice(firstRow, lastRow + 1);
            this.applyDelta({
                start: range.start,
                end: range.end,
                action: "remove",
                lines: this.getLinesForRange(range)
            });
            return deletedLines;
        };
        this.removeNewLine = function (row) {
            if (row < this.getLength() - 1 && row >= 0) {
                this.applyDelta({
                    start: this.pos(row, this.getLine(row).length),
                    end: this.pos(row + 1, 0),
                    action: "remove",
                    lines: ["", ""]
                });
            }
        };
        this.replace = function (range, text) {
            if (!(range instanceof Range))
                range = Range.fromPoints(range.start, range.end);
            if (text.length === 0 && range.isEmpty())
                return range.start;
            if (text == this.getTextRange(range))
                return range.end;
            this.remove(range);
            var end;
            if (text) {
                end = this.insert(range.start, text);
            }
            else {
                end = range.start;
            }
            return end;
        };
        this.applyDeltas = function (deltas) {
            for (var i = 0; i < deltas.length; i++) {
                this.applyDelta(deltas[i]);
            }
        };
        this.revertDeltas = function (deltas) {
            for (var i = deltas.length - 1; i >= 0; i--) {
                this.revertDelta(deltas[i]);
            }
        };
        this.applyDelta = function (delta, doNotValidate) {
            var isInsert = delta.action == "insert";
            if (isInsert ? delta.lines.length <= 1 && !delta.lines[0]
                : !Range.comparePoints(delta.start, delta.end)) {
                return;
            }
            if (isInsert && delta.lines.length > 20000)
                this.$splitAndapplyLargeDelta(delta, 20000);
            applyDelta(this.$lines, delta, doNotValidate);
            this._signal("change", delta);
        };
        this.$splitAndapplyLargeDelta = function (delta, MAX) {
            var lines = delta.lines;
            var l = lines.length;
            var row = delta.start.row;
            var column = delta.start.column;
            var from = 0, to = 0;
            do {
                from = to;
                to += MAX - 1;
                var chunk = lines.slice(from, to);
                if (to > l) {
                    delta.lines = chunk;
                    delta.start.row = row + from;
                    delta.start.column = column;
                    break;
                }
                chunk.push("");
                this.applyDelta({
                    start: this.pos(row + from, column),
                    end: this.pos(row + to, column = 0),
                    action: delta.action,
                    lines: chunk
                }, true);
            } while (true);
        };
        this.revertDelta = function (delta) {
            this.applyDelta({
                start: this.clonePos(delta.start),
                end: this.clonePos(delta.end),
                action: (delta.action == "insert" ? "remove" : "insert"),
                lines: delta.lines.slice()
            });
        };
        this.indexToPosition = function (index, startRow) {
            var lines = this.$lines || this.getAllLines();
            var newlineLength = this.getNewLineCharacter().length;
            for (var i = startRow || 0, l = lines.length; i < l; i++) {
                index -= lines[i].length + newlineLength;
                if (index < 0)
                    return { row: i, column: index + lines[i].length + newlineLength };
            }
            return { row: l - 1, column: lines[l - 1].length };
        };
        this.positionToIndex = function (pos, startRow) {
            var lines = this.$lines || this.getAllLines();
            var newlineLength = this.getNewLineCharacter().length;
            var index = 0;
            var row = Math.min(pos.row, lines.length);
            for (var i = startRow || 0; i < row; ++i)
                index += lines[i].length + newlineLength;
            return index + pos.column;
        };
    }).call(Document.prototype);
});
define("ace/worker/mirror", ["require", "exports", "module", "ace/range", "ace/document", "ace/lib/lang"], function (require, exports, module) {
    "use strict";
    var Range = range$0.Range;
    var Document = document.Document;
    var Mirror = function (sender) {
        this.sender = sender;
        var doc = this.doc = new Document("");
        var deferredUpdate = this.deferredUpdate = lang.delayedCall(this.onUpdate.bind(this));
        var _self = this;
        sender.on("change", function (e) {
            var data = e.data;
            if (data[0].start) {
                doc.applyDeltas(data);
            }
            else {
                for (var i = 0; i < data.length; i += 2) {
                    if (Array.isArray(data[i + 1])) {
                        var d = { action: "insert", start: data[i], lines: data[i + 1] };
                    }
                    else {
                        var d = { action: "remove", start: data[i], end: data[i + 1] };
                    }
                    doc.applyDelta(d, true);
                }
            }
            if (_self.$timeout)
                return deferredUpdate.schedule(_self.$timeout);
            _self.onUpdate();
        });
    };
    (function () {
        this.$timeout = 500;
        this.setTimeout = function (timeout) {
            this.$timeout = timeout;
        };
        this.setValue = function (value) {
            this.doc.setValue(value);
            this.deferredUpdate.schedule(this.$timeout);
        };
        this.getValue = function (callbackId) {
            this.sender.callback(this.doc.getValue(), callbackId);
        };
        this.onUpdate = function () {
        };
        this.isPending = function () {
            return this.deferredUpdate.isPending();
        };
    }).call(Mirror.prototype);
});
define("ace/mode/html/saxparser", ["require", "exports", "module"], function (require, exports, module) {
});
define("ace/mode/html_worker", ["require", "exports", "module", "ace/lib/oop", "ace/lib/lang", "ace/worker/mirror", "ace/mode/html/saxparser"], function (require, exports, module) {
    "use strict";
    var lang = lang;
    var Mirror = mirror.Mirror;
    var SAXParser = saxparser.SAXParser;
    var errorTypes = {
        "expected-doctype-but-got-start-tag": "info",
        "expected-doctype-but-got-chars": "info",
        "non-html-root": "info"
    };
    var Worker = function (sender) {
        Mirror.call(this, sender);
        this.setTimeout(400);
        this.context = null;
    };
    oop.inherits(Worker, Mirror);
    (function () {
        this.setOptions = function (options) {
            this.context = options.context;
        };
        this.onUpdate = function () {
            var value = this.doc.getValue();
            if (!value)
                return;
            var parser = new SAXParser();
            var errors = [];
            var noop = function () { };
            parser.contentHandler = {
                startDocument: noop,
                endDocument: noop,
                startElement: noop,
                endElement: noop,
                characters: noop
            };
            parser.errorHandler = {
                error: function (message, location, code) {
                    errors.push({
                        row: location.line,
                        column: location.column,
                        text: message,
                        type: errorTypes[code] || "error"
                    });
                }
            };
            if (this.context)
                parser.parseFragment(value, this.context);
            else
                parser.parse(value);
            this.sender.emit("error", errors);
        };
    }).call(Worker.prototype);
});
define("ace/lib/es5-shim", ["require", "exports", "module"], function (require, exports, module) {
    function Empty() { }
    if (!Function.prototype.bind) {
        Function.prototype.bind = function bind(that) {
            var target = this;
            if (typeof target != "function") {
                throw new TypeError("Function.prototype.bind called on incompatible " + target);
            }
            var args = slice.call(arguments, 1); // for normal call
            var bound = function () {
                if (this instanceof bound) {
                    var result = target.apply(this, args.concat(slice.call(arguments)));
                    if (Object(result) === result) {
                        return result;
                    }
                    return this;
                }
                else {
                    return target.apply(that, args.concat(slice.call(arguments)));
                }
            };
            if (target.prototype) {
                Empty.prototype = target.prototype;
                bound.prototype = new Empty();
                Empty.prototype = null;
            }
            return bound;
        };
    }
    var call = Function.prototype.call;
    var prototypeOfArray = Array.prototype;
    var prototypeOfObject = Object.prototype;
    var slice = prototypeOfArray.slice;
    var _toString = call.bind(prototypeOfObject.toString);
    var owns = call.bind(prototypeOfObject.hasOwnProperty);
    var defineGetter;
    var defineSetter;
    var lookupGetter;
    var lookupSetter;
    var supportsAccessors;
    if ((supportsAccessors = owns(prototypeOfObject, "__defineGetter__"))) {
        defineGetter = call.bind(prototypeOfObject.__defineGetter__);
        defineSetter = call.bind(prototypeOfObject.__defineSetter__);
        lookupGetter = call.bind(prototypeOfObject.__lookupGetter__);
        lookupSetter = call.bind(prototypeOfObject.__lookupSetter__);
    }
    if ([1, 2].splice(0).length != 2) {
        if (function () {
            function makeArray(l) {
                var a = new Array(l + 2);
                a[0] = a[1] = 0;
                return a;
            }
            var array = [], lengthBefore;
            array.splice.apply(array, makeArray(20));
            array.splice.apply(array, makeArray(26));
            lengthBefore = array.length; //46
            array.splice(5, 0, "XXX"); // add one element
            lengthBefore + 1 == array.length;
            if (lengthBefore + 1 == array.length) {
                return true; // has right splice implementation without bugs
            }
        }()) { //IE 6/7
            var array_splice = Array.prototype.splice;
            Array.prototype.splice = function (start, deleteCount) {
                if (!arguments.length) {
                    return [];
                }
                else {
                    return array_splice.apply(this, [
                        start === void 0 ? 0 : start,
                        deleteCount === void 0 ? (this.length - start) : deleteCount
                    ].concat(slice.call(arguments, 2)));
                }
            };
        }
        else { //IE8
            Array.prototype.splice = function (pos, removeCount) {
                var length = this.length;
                if (pos > 0) {
                    if (pos > length)
                        pos = length;
                }
                else if (pos == void 0) {
                    pos = 0;
                }
                else if (pos < 0) {
                    pos = Math.max(length + pos, 0);
                }
                if (!(pos + removeCount < length))
                    removeCount = length - pos;
                var removed = this.slice(pos, pos + removeCount);
                var insert = slice.call(arguments, 2);
                var add = insert.length;
                if (pos === length) {
                    if (add) {
                        this.push.apply(this, insert);
                    }
                }
                else {
                    var remove = Math.min(removeCount, length - pos);
                    var tailOldPos = pos + remove;
                    var tailNewPos = tailOldPos + add - remove;
                    var tailCount = length - tailOldPos;
                    var lengthAfterRemove = length - remove;
                    if (tailNewPos < tailOldPos) { // case A
                        for (var i = 0; i < tailCount; ++i) {
                            this[tailNewPos + i] = this[tailOldPos + i];
                        }
                    }
                    else if (tailNewPos > tailOldPos) { // case B
                        for (i = tailCount; i--;) {
                            this[tailNewPos + i] = this[tailOldPos + i];
                        }
                    } // else, add == remove (nothing to do)
                    if (add && pos === lengthAfterRemove) {
                        this.length = lengthAfterRemove; // truncate array
                        this.push.apply(this, insert);
                    }
                    else {
                        this.length = lengthAfterRemove + add; // reserves space
                        for (i = 0; i < add; ++i) {
                            this[pos + i] = insert[i];
                        }
                    }
                }
                return removed;
            };
        }
    }
    if (!Array.isArray) {
        Array.isArray = function isArray(obj) {
            return _toString(obj) == "[object Array]";
        };
    }
    var boxedString = Object("a"), splitString = boxedString[0] != "a" || !(0 in boxedString);
    if (!Array.prototype.forEach) {
        Array.prototype.forEach = function forEach(fun /*, thisp*/) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, thisp = arguments[1], i = -1, length = self.length >>> 0;
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(); // TODO message
            }
            while (++i < length) {
                if (i in self) {
                    fun.call(thisp, self[i], i, object);
                }
            }
        };
    }
    if (!Array.prototype.map) {
        Array.prototype.map = function map(fun /*, thisp*/) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, length = self.length >>> 0, result = Array(length), thisp = arguments[1];
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(fun + " is not a function");
            }
            for (var i = 0; i < length; i++) {
                if (i in self)
                    result[i] = fun.call(thisp, self[i], i, object);
            }
            return result;
        };
    }
    if (!Array.prototype.filter) {
        Array.prototype.filter = function filter(fun /*, thisp */) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, length = self.length >>> 0, result = [], value, thisp = arguments[1];
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(fun + " is not a function");
            }
            for (var i = 0; i < length; i++) {
                if (i in self) {
                    value = self[i];
                    if (fun.call(thisp, value, i, object)) {
                        result.push(value);
                    }
                }
            }
            return result;
        };
    }
    if (!Array.prototype.every) {
        Array.prototype.every = function every(fun /*, thisp */) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, length = self.length >>> 0, thisp = arguments[1];
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(fun + " is not a function");
            }
            for (var i = 0; i < length; i++) {
                if (i in self && !fun.call(thisp, self[i], i, object)) {
                    return false;
                }
            }
            return true;
        };
    }
    if (!Array.prototype.some) {
        Array.prototype.some = function some(fun /*, thisp */) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, length = self.length >>> 0, thisp = arguments[1];
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(fun + " is not a function");
            }
            for (var i = 0; i < length; i++) {
                if (i in self && fun.call(thisp, self[i], i, object)) {
                    return true;
                }
            }
            return false;
        };
    }
    if (!Array.prototype.reduce) {
        Array.prototype.reduce = function reduce(fun /*, initial*/) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, length = self.length >>> 0;
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(fun + " is not a function");
            }
            if (!length && arguments.length == 1) {
                throw new TypeError("reduce of empty array with no initial value");
            }
            var i = 0;
            var result;
            if (arguments.length >= 2) {
                result = arguments[1];
            }
            else {
                do {
                    if (i in self) {
                        result = self[i++];
                        break;
                    }
                    if (++i >= length) {
                        throw new TypeError("reduce of empty array with no initial value");
                    }
                } while (true);
            }
            for (; i < length; i++) {
                if (i in self) {
                    result = fun.call(void 0, result, self[i], i, object);
                }
            }
            return result;
        };
    }
    if (!Array.prototype.reduceRight) {
        Array.prototype.reduceRight = function reduceRight(fun /*, initial*/) {
            var object = toObject(this), self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                object, length = self.length >>> 0;
            if (_toString(fun) != "[object Function]") {
                throw new TypeError(fun + " is not a function");
            }
            if (!length && arguments.length == 1) {
                throw new TypeError("reduceRight of empty array with no initial value");
            }
            var result, i = length - 1;
            if (arguments.length >= 2) {
                result = arguments[1];
            }
            else {
                do {
                    if (i in self) {
                        result = self[i--];
                        break;
                    }
                    if (--i < 0) {
                        throw new TypeError("reduceRight of empty array with no initial value");
                    }
                } while (true);
            }
            do {
                if (i in this) {
                    result = fun.call(void 0, result, self[i], i, object);
                }
            } while (i--);
            return result;
        };
    }
    if (!Array.prototype.indexOf || ([0, 1].indexOf(1, 2) != -1)) {
        Array.prototype.indexOf = function indexOf(sought /*, fromIndex */) {
            var self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                toObject(this), length = self.length >>> 0;
            if (!length) {
                return -1;
            }
            var i = 0;
            if (arguments.length > 1) {
                i = toInteger(arguments[1]);
            }
            i = i >= 0 ? i : Math.max(0, length + i);
            for (; i < length; i++) {
                if (i in self && self[i] === sought) {
                    return i;
                }
            }
            return -1;
        };
    }
    if (!Array.prototype.lastIndexOf || ([0, 1].lastIndexOf(0, -3) != -1)) {
        Array.prototype.lastIndexOf = function lastIndexOf(sought /*, fromIndex */) {
            var self = splitString && _toString(this) == "[object String]" ?
                this.split("") :
                toObject(this), length = self.length >>> 0;
            if (!length) {
                return -1;
            }
            var i = length - 1;
            if (arguments.length > 1) {
                i = Math.min(i, toInteger(arguments[1]));
            }
            i = i >= 0 ? i : length - Math.abs(i);
            for (; i >= 0; i--) {
                if (i in self && sought === self[i]) {
                    return i;
                }
            }
            return -1;
        };
    }
    if (!Object.getPrototypeOf) {
        Object.getPrototypeOf = function getPrototypeOf(object) {
            return object.__proto__ || (object.constructor ?
                object.constructor.prototype :
                prototypeOfObject);
        };
    }
    if (!Object.getOwnPropertyDescriptor) {
        var ERR_NON_OBJECT = "Object.getOwnPropertyDescriptor called on a " +
            "non-object: ";
        Object.getOwnPropertyDescriptor = function getOwnPropertyDescriptor(object, property) {
            if ((typeof object != "object" && typeof object != "function") || object === null)
                throw new TypeError(ERR_NON_OBJECT + object);
            if (!owns(object, property))
                return;
            var descriptor, getter, setter;
            descriptor = { enumerable: true, configurable: true };
            if (supportsAccessors) {
                var prototype = object.__proto__;
                object.__proto__ = prototypeOfObject;
                var getter = lookupGetter(object, property);
                var setter = lookupSetter(object, property);
                object.__proto__ = prototype;
                if (getter || setter) {
                    if (getter)
                        descriptor.get = getter;
                    if (setter)
                        descriptor.set = setter;
                    return descriptor;
                }
            }
            descriptor.value = object[property];
            return descriptor;
        };
    }
    if (!Object.getOwnPropertyNames) {
        Object.getOwnPropertyNames = function getOwnPropertyNames(object) {
            return Object.keys(object);
        };
    }
    if (!Object.create) {
        var createEmpty;
        if (Object.prototype.__proto__ === null) {
            createEmpty = function () {
                return { "__proto__": null };
            };
        }
        else {
            createEmpty = function () {
                var empty = {};
                for (var i in empty)
                    empty[i] = null;
                empty.constructor =
                    empty.hasOwnProperty =
                        empty.propertyIsEnumerable =
                            empty.isPrototypeOf =
                                empty.toLocaleString =
                                    empty.toString =
                                        empty.valueOf =
                                            empty.__proto__ = null;
                return empty;
            };
        }
        Object.create = function create(prototype, properties) {
            var object;
            if (prototype === null) {
                object = createEmpty();
            }
            else {
                if (typeof prototype != "object")
                    throw new TypeError("typeof prototype[" + (typeof prototype) + "] != 'object'");
                var Type = function () { };
                Type.prototype = prototype;
                object = new Type();
                object.__proto__ = prototype;
            }
            if (properties !== void 0)
                Object.defineProperties(object, properties);
            return object;
        };
    }
    function doesDefinePropertyWork(object) {
        try {
            Object.defineProperty(object, "sentinel", {});
            return "sentinel" in object;
        }
        catch (exception) {
        }
    }
    if (Object.defineProperty) {
        var definePropertyWorksOnObject = doesDefinePropertyWork({});
        var definePropertyWorksOnDom = typeof document == "undefined" ||
            doesDefinePropertyWork(document.createElement("div"));
        if (!definePropertyWorksOnObject || !definePropertyWorksOnDom) {
            var definePropertyFallback = Object.defineProperty;
        }
    }
    if (!Object.defineProperty || definePropertyFallback) {
        var ERR_NON_OBJECT_DESCRIPTOR = "Property description must be an object: ";
        var ERR_NON_OBJECT_TARGET = "Object.defineProperty called on non-object: ";
        var ERR_ACCESSORS_NOT_SUPPORTED = "getters & setters can not be defined " +
            "on this javascript engine";
        Object.defineProperty = function defineProperty(object, property, descriptor) {
            if ((typeof object != "object" && typeof object != "function") || object === null)
                throw new TypeError(ERR_NON_OBJECT_TARGET + object);
            if ((typeof descriptor != "object" && typeof descriptor != "function") || descriptor === null)
                throw new TypeError(ERR_NON_OBJECT_DESCRIPTOR + descriptor);
            if (definePropertyFallback) {
                try {
                    return definePropertyFallback.call(Object, object, property, descriptor);
                }
                catch (exception) {
                }
            }
            if (owns(descriptor, "value")) {
                if (supportsAccessors && (lookupGetter(object, property) ||
                    lookupSetter(object, property))) {
                    var prototype = object.__proto__;
                    object.__proto__ = prototypeOfObject;
                    delete object[property];
                    object[property] = descriptor.value;
                    object.__proto__ = prototype;
                }
                else {
                    object[property] = descriptor.value;
                }
            }
            else {
                if (!supportsAccessors)
                    throw new TypeError(ERR_ACCESSORS_NOT_SUPPORTED);
                if (owns(descriptor, "get"))
                    defineGetter(object, property, descriptor.get);
                if (owns(descriptor, "set"))
                    defineSetter(object, property, descriptor.set);
            }
            return object;
        };
    }
    if (!Object.defineProperties) {
        Object.defineProperties = function defineProperties(object, properties) {
            for (var property in properties) {
                if (owns(properties, property))
                    Object.defineProperty(object, property, properties[property]);
            }
            return object;
        };
    }
    if (!Object.seal) {
        Object.seal = function seal(object) {
            return object;
        };
    }
    if (!Object.freeze) {
        Object.freeze = function freeze(object) {
            return object;
        };
    }
    try {
        Object.freeze(function () { });
    }
    catch (exception) {
        Object.freeze = (function freeze(freezeObject) {
            return function freeze(object) {
                if (typeof object == "function") {
                    return object;
                }
                else {
                    return freezeObject(object);
                }
            };
        })(Object.freeze);
    }
    if (!Object.preventExtensions) {
        Object.preventExtensions = function preventExtensions(object) {
            return object;
        };
    }
    if (!Object.isSealed) {
        Object.isSealed = function isSealed(object) {
            return false;
        };
    }
    if (!Object.isFrozen) {
        Object.isFrozen = function isFrozen(object) {
            return false;
        };
    }
    if (!Object.isExtensible) {
        Object.isExtensible = function isExtensible(object) {
            if (Object(object) === object) {
                throw new TypeError(); // TODO message
            }
            var name = '';
            while (owns(object, name)) {
                name += '?';
            }
            object[name] = true;
            var returnValue = owns(object, name);
            delete object[name];
            return returnValue;
        };
    }
    if (!Object.keys) {
        var hasDontEnumBug = true, dontEnums = [
            "toString",
            "toLocaleString",
            "valueOf",
            "hasOwnProperty",
            "isPrototypeOf",
            "propertyIsEnumerable",
            "constructor"
        ], dontEnumsLength = dontEnums.length;
        for (var key in { "toString": null }) {
            hasDontEnumBug = false;
        }
        Object.keys = function keys(object) {
            if ((typeof object != "object" && typeof object != "function") ||
                object === null) {
                throw new TypeError("Object.keys called on a non-object");
            }
            var keys = [];
            for (var name in object) {
                if (owns(object, name)) {
                    keys.push(name);
                }
            }
            if (hasDontEnumBug) {
                for (var i = 0, ii = dontEnumsLength; i < ii; i++) {
                    var dontEnum = dontEnums[i];
                    if (owns(object, dontEnum)) {
                        keys.push(dontEnum);
                    }
                }
            }
            return keys;
        };
    }
    if (!Date.now) {
        Date.now = function now() {
            return new Date().getTime();
        };
    }
    var ws = "\x09\x0A\x0B\x0C\x0D\x20\xA0\u1680\u180E\u2000\u2001\u2002\u2003" +
        "\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u202F\u205F\u3000\u2028" +
        "\u2029\uFEFF";
    if (!String.prototype.trim || ws.trim()) {
        ws = "[" + ws + "]";
        var trimBeginRegexp = new RegExp("^" + ws + ws + "*"), trimEndRegexp = new RegExp(ws + ws + "*$");
        String.prototype.trim = function trim() {
            return String(this).replace(trimBeginRegexp, "").replace(trimEndRegexp, "");
        };
    }
    function toInteger(n) {
        n = +n;
        if (n !== n) { // isNaN
            n = 0;
        }
        else if (n !== 0 && n !== (1 / 0) && n !== -(1 / 0)) {
            n = (n > 0 || -1) * Math.floor(Math.abs(n));
        }
        return n;
    }
    function isPrimitive(input) {
        var type = typeof input;
        return (input === null ||
            type === "undefined" ||
            type === "boolean" ||
            type === "number" ||
            type === "string");
    }
    function toPrimitive(input) {
        var val, valueOf, toString;
        if (isPrimitive(input)) {
            return input;
        }
        valueOf = input.valueOf;
        if (typeof valueOf === "function") {
            val = valueOf.call(input);
            if (isPrimitive(val)) {
                return val;
            }
        }
        toString = input.toString;
        if (typeof toString === "function") {
            val = toString.call(input);
            if (isPrimitive(val)) {
                return val;
            }
        }
        throw new TypeError();
    }
    var toObject = function (o) {
        if (o == null) { // this matches both null and undefined
            throw new TypeError("can't convert " + o + " to object");
        }
        return Object(o);
    };
});
export const inherits = function (ctor, superCtor) {
    ctor.super_ = superCtor;
    ctor.prototype = Object.create(superCtor.prototype, {
        constructor: {
            value: ctor,
            enumerable: false,
            writable: true,
            configurable: true
        }
    });
};
export const mixin = function (obj, mixin) {
    for (var key in mixin) {
        obj[key] = mixin[key];
    }
    return obj;
};
export const implement = function (proto, mixin) {
    exports.mixin(proto, mixin);
};
export const last = function (a) {
    return a[a.length - 1];
};
export const stringReverse = function (string) {
    return string.split("").reverse().join("");
};
export const stringRepeat = function (string, count) {
    var result = '';
    while (count > 0) {
        if (count & 1)
            result += string;
        if (count >>= 1)
            string += string;
    }
    return result;
};
export const stringTrimLeft = function (string) {
    return string.replace(trimBeginRegexp, '');
};
export const stringTrimRight = function (string) {
    return string.replace(trimEndRegexp, '');
};
export const copyObject = function (obj) {
    var copy = {};
    for (var key in obj) {
        copy[key] = obj[key];
    }
    return copy;
};
export const copyArray = function (array) {
    var copy = [];
    for (var i = 0, l = array.length; i < l; i++) {
        if (array[i] && typeof array[i] == "object")
            copy[i] = this.copyObject(array[i]);
        else
            copy[i] = array[i];
    }
    return copy;
};
export function deepCopy(obj) {
    if (typeof obj !== "object" || !obj)
        return obj;
    var copy;
    if (Array.isArray(obj)) {
        copy = [];
        for (var key = 0; key < obj.length; key++) {
            copy[key] = deepCopy(obj[key]);
        }
        return copy;
    }
    if (Object.prototype.toString.call(obj) !== "[object Object]")
        return obj;
    copy = {};
    for (var key in obj)
        copy[key] = deepCopy(obj[key]);
    return copy;
}
export const arrayToMap = function (arr) {
    var map = {};
    for (var i = 0; i < arr.length; i++) {
        map[arr[i]] = 1;
    }
    return map;
};
export const createMap = function (props) {
    var map = Object.create(null);
    for (var i in props) {
        map[i] = props[i];
    }
    return map;
};
export const arrayRemove = function (array, value) {
    for (var i = 0; i <= array.length; i++) {
        if (value === array[i]) {
            array.splice(i, 1);
        }
    }
};
export const escapeRegExp = function (str) {
    return str.replace(/([.*+?^${}()|[\]\/\\])/g, '\\$1');
};
export const escapeHTML = function (str) {
    return str.replace(/&/g, "&#38;").replace(/"/g, "&#34;").replace(/'/g, "&#39;").replace(/</g, "&#60;");
};
export const getMatchOffsets = function (string, regExp) {
    var matches = [];
    string.replace(regExp, function (str) {
        matches.push({
            offset: arguments[arguments.length - 2],
            length: str.length
        });
    });
    return matches;
};
export const deferredCall = function (fcn) {
    var timer = null;
    var callback = function () {
        timer = null;
        fcn();
    };
    var deferred = function (timeout) {
        deferred.cancel();
        timer = setTimeout(callback, timeout || 0);
        return deferred;
    };
    deferred.schedule = deferred;
    deferred.call = function () {
        this.cancel();
        fcn();
        return deferred;
    };
    deferred.cancel = function () {
        clearTimeout(timer);
        timer = null;
        return deferred;
    };
    deferred.isPending = function () {
        return timer;
    };
    return deferred;
};
export const delayedCall = function (fcn, defaultTimeout) {
    var timer = null;
    var callback = function () {
        timer = null;
        fcn();
    };
    var _self = function (timeout) {
        if (timer == null)
            timer = setTimeout(callback, timeout || defaultTimeout);
    };
    _self.delay = function (timeout) {
        timer && clearTimeout(timer);
        timer = setTimeout(callback, timeout || defaultTimeout);
    };
    _self.schedule = _self;
    _self.call = function () {
        this.cancel();
        fcn();
    };
    _self.cancel = function () {
        timer && clearTimeout(timer);
        timer = null;
    };
    _self.isPending = function () {
        return timer;
    };
    return _self;
};
export const applyDelta = function (docLines, delta, doNotValidate) {
    var row = delta.start.row;
    var startColumn = delta.start.column;
    var line = docLines[row] || "";
    switch (delta.action) {
        case "insert":
            var lines = delta.lines;
            if (lines.length === 1) {
                docLines[row] = line.substring(0, startColumn) + delta.lines[0] + line.substring(startColumn);
            }
            else {
                var args = [row, 1].concat(delta.lines);
                docLines.splice.apply(docLines, args);
                docLines[row] = line.substring(0, startColumn) + docLines[row];
                docLines[row + delta.lines.length - 1] += line.substring(startColumn);
            }
            break;
        case "remove":
            var endColumn = delta.end.column;
            var endRow = delta.end.row;
            if (row === endRow) {
                docLines[row] = line.substring(0, startColumn) + line.substring(endColumn);
            }
            else {
                docLines.splice(row, endRow - row + 1, line.substring(0, startColumn) + docLines[endRow].substring(endColumn));
            }
            break;
    }
};
export const SVGTagMap = {
    "altglyph": "altGlyph",
    "altglyphdef": "altGlyphDef",
    "altglyphitem": "altGlyphItem",
    "animatecolor": "animateColor",
    "animatemotion": "animateMotion",
    "animatetransform": "animateTransform",
    "clippath": "clipPath",
    "feblend": "feBlend",
    "fecolormatrix": "feColorMatrix",
    "fecomponenttransfer": "feComponentTransfer",
    "fecomposite": "feComposite",
    "feconvolvematrix": "feConvolveMatrix",
    "fediffuselighting": "feDiffuseLighting",
    "fedisplacementmap": "feDisplacementMap",
    "fedistantlight": "feDistantLight",
    "feflood": "feFlood",
    "fefunca": "feFuncA",
    "fefuncb": "feFuncB",
    "fefuncg": "feFuncG",
    "fefuncr": "feFuncR",
    "fegaussianblur": "feGaussianBlur",
    "feimage": "feImage",
    "femerge": "feMerge",
    "femergenode": "feMergeNode",
    "femorphology": "feMorphology",
    "feoffset": "feOffset",
    "fepointlight": "fePointLight",
    "fespecularlighting": "feSpecularLighting",
    "fespotlight": "feSpotLight",
    "fetile": "feTile",
    "feturbulence": "feTurbulence",
    "foreignobject": "foreignObject",
    "glyphref": "glyphRef",
    "lineargradient": "linearGradient",
    "radialgradient": "radialGradient",
    "textpath": "textPath"
};
export const MATHMLAttributeMap = {
    definitionurl: 'definitionURL'
};
export const SVGAttributeMap = {
    attributename: 'attributeName',
    attributetype: 'attributeType',
    basefrequency: 'baseFrequency',
    baseprofile: 'baseProfile',
    calcmode: 'calcMode',
    clippathunits: 'clipPathUnits',
    contentscripttype: 'contentScriptType',
    contentstyletype: 'contentStyleType',
    diffuseconstant: 'diffuseConstant',
    edgemode: 'edgeMode',
    externalresourcesrequired: 'externalResourcesRequired',
    filterres: 'filterRes',
    filterunits: 'filterUnits',
    glyphref: 'glyphRef',
    gradienttransform: 'gradientTransform',
    gradientunits: 'gradientUnits',
    kernelmatrix: 'kernelMatrix',
    kernelunitlength: 'kernelUnitLength',
    keypoints: 'keyPoints',
    keysplines: 'keySplines',
    keytimes: 'keyTimes',
    lengthadjust: 'lengthAdjust',
    limitingconeangle: 'limitingConeAngle',
    markerheight: 'markerHeight',
    markerunits: 'markerUnits',
    markerwidth: 'markerWidth',
    maskcontentunits: 'maskContentUnits',
    maskunits: 'maskUnits',
    numoctaves: 'numOctaves',
    pathlength: 'pathLength',
    patterncontentunits: 'patternContentUnits',
    patterntransform: 'patternTransform',
    patternunits: 'patternUnits',
    pointsatx: 'pointsAtX',
    pointsaty: 'pointsAtY',
    pointsatz: 'pointsAtZ',
    preservealpha: 'preserveAlpha',
    preserveaspectratio: 'preserveAspectRatio',
    primitiveunits: 'primitiveUnits',
    refx: 'refX',
    refy: 'refY',
    repeatcount: 'repeatCount',
    repeatdur: 'repeatDur',
    requiredextensions: 'requiredExtensions',
    requiredfeatures: 'requiredFeatures',
    specularconstant: 'specularConstant',
    specularexponent: 'specularExponent',
    spreadmethod: 'spreadMethod',
    startoffset: 'startOffset',
    stddeviation: 'stdDeviation',
    stitchtiles: 'stitchTiles',
    surfacescale: 'surfaceScale',
    systemlanguage: 'systemLanguage',
    tablevalues: 'tableValues',
    targetx: 'targetX',
    targety: 'targetY',
    textlength: 'textLength',
    viewbox: 'viewBox',
    viewtarget: 'viewTarget',
    xchannelselector: 'xChannelSelector',
    ychannelselector: 'yChannelSelector',
    zoomandpan: 'zoomAndPan'
};
export const ForeignAttributeMap = {
    "xlink:actuate": { prefix: "xlink", localName: "actuate", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xlink:arcrole": { prefix: "xlink", localName: "arcrole", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xlink:href": { prefix: "xlink", localName: "href", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xlink:role": { prefix: "xlink", localName: "role", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xlink:show": { prefix: "xlink", localName: "show", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xlink:title": { prefix: "xlink", localName: "title", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xlink:type": { prefix: "xlink", localName: "title", namespaceURI: "http://www.w3.org/1999/xlink" },
    "xml:base": { prefix: "xml", localName: "base", namespaceURI: "http://www.w3.org/XML/1998/namespace" },
    "xml:lang": { prefix: "xml", localName: "lang", namespaceURI: "http://www.w3.org/XML/1998/namespace" },
    "xml:space": { prefix: "xml", localName: "space", namespaceURI: "http://www.w3.org/XML/1998/namespace" },
    "xmlns": { prefix: null, localName: "xmlns", namespaceURI: "http://www.w3.org/2000/xmlns/" },
    "xmlns:xlink": { prefix: "xmlns", localName: "xlink", namespaceURI: "http://www.w3.org/2000/xmlns/" },
};
export const null-character = "Null character in input stream, replaced with U+FFFD.";
export const invalid-codepoint = "Invalid codepoint in stream";
export const incorrectly-placed-solidus = "Solidus (/) incorrectly placed in tag.";
export const incorrect-cr-newline-entity = "Incorrect CR newline entity, replaced with LF.";
export const illegal-windows-1252-entity = "Entity used with illegal number (windows-1252 reference).";
export const cant-convert-numeric-entity = "Numeric entity couldn't be converted to character (codepoint U+{charAsInt}).";
export const invalid-numeric-entity-replaced = "Numeric entity represents an illegal codepoint. Expanded to the C1 controls range.";
export const numeric-entity-without-semicolon = "Numeric entity didn't end with ';'.";
export const expected-numeric-entity-but-got-eof = "Numeric entity expected. Got end of file instead.";
export const expected-numeric-entity = "Numeric entity expected but none found.";
export const named-entity-without-semicolon = "Named entity didn't end with ';'.";
export const expected-named-entity = "Named entity expected. Got none.";
export const attributes-in-end-tag = "End tag contains unexpected attributes.";
export const self-closing-flag-on-end-tag = "End tag contains unexpected self-closing flag.";
export const bare-less-than-sign-at-eof = "End of file after <.";
export const expected-tag-name-but-got-right-bracket = "Expected tag name. Got '>' instead.";
export const expected-tag-name-but-got-question-mark = "Expected tag name. Got '?' instead. (HTML doesn't support processing instructions.)";
export const expected-tag-name = "Expected tag name. Got something else instead.";
export const expected-closing-tag-but-got-right-bracket = "Expected closing tag. Got '>' instead. Ignoring '</>'.";
export const expected-closing-tag-but-got-eof = "Expected closing tag. Unexpected end of file.";
export const expected-closing-tag-but-got-char = "Expected closing tag. Unexpected character '{data}' found.";
export const eof-in-tag-name = "Unexpected end of file in the tag name.";
export const expected-attribute-name-but-got-eof = "Unexpected end of file. Expected attribute name instead.";
export const eof-in-attribute-name = "Unexpected end of file in attribute name.";
export const invalid-character-in-attribute-name = "Invalid character in attribute name.";
export const duplicate-attribute = "Dropped duplicate attribute '{name}' on tag.";
export const expected-end-of-tag-but-got-eof = "Unexpected end of file. Expected = or end of tag.";
export const expected-attribute-value-but-got-eof = "Unexpected end of file. Expected attribute value.";
export const expected-attribute-value-but-got-right-bracket = "Expected attribute value. Got '>' instead.";
export const unexpected-character-in-unquoted-attribute-value = "Unexpected character in unquoted attribute";
export const invalid-character-after-attribute-name = "Unexpected character after attribute name.";
export const unexpected-character-after-attribute-value = "Unexpected character after attribute value.";
export const eof-in-attribute-value-double-quote = "Unexpected end of file in attribute value (\").";
export const eof-in-attribute-value-single-quote = "Unexpected end of file in attribute value (').";
export const eof-in-attribute-value-no-quotes = "Unexpected end of file in attribute value.";
export const eof-after-attribute-value = "Unexpected end of file after attribute value.";
export const unexpected-eof-after-solidus-in-tag = "Unexpected end of file in tag. Expected >.";
export const unexpected-character-after-solidus-in-tag = "Unexpected character after / in tag. Expected >.";
export const expected-dashes-or-doctype = "Expected '--' or 'DOCTYPE'. Not found.";
export const unexpected-bang-after-double-dash-in-comment = "Unexpected ! after -- in comment.";
export const incorrect-comment = "Incorrect comment.";
export const eof-in-comment = "Unexpected end of file in comment.";
export const eof-in-comment-end-dash = "Unexpected end of file in comment (-).";
export const unexpected-dash-after-double-dash-in-comment = "Unexpected '-' after '--' found in comment.";
export const eof-in-comment-double-dash = "Unexpected end of file in comment (--).";
export const eof-in-comment-end-bang-state = "Unexpected end of file in comment.";
export const unexpected-char-in-comment = "Unexpected character in comment found.";
export const need-space-after-doctype = "No space after literal string 'DOCTYPE'.";
export const expected-doctype-name-but-got-right-bracket = "Unexpected > character. Expected DOCTYPE name.";
export const expected-doctype-name-but-got-eof = "Unexpected end of file. Expected DOCTYPE name.";
export const eof-in-doctype-name = "Unexpected end of file in DOCTYPE name.";
export const eof-in-doctype = "Unexpected end of file in DOCTYPE.";
export const expected-space-or-right-bracket-in-doctype = "Expected space or '>'. Got '{data}'.";
export const unexpected-end-of-doctype = "Unexpected end of DOCTYPE.";
export const unexpected-char-in-doctype = "Unexpected character in DOCTYPE.";
export const eof-in-bogus-doctype = "Unexpected end of file in bogus doctype.";
export const eof-in-innerhtml = "Unexpected EOF in inner html mode.";
export const unexpected-doctype = "Unexpected DOCTYPE. Ignored.";
export const non-html-root = "html needs to be the first start tag.";
export const expected-doctype-but-got-eof = "Unexpected End of file. Expected DOCTYPE.";
export const unknown-doctype = "Erroneous DOCTYPE. Expected <!DOCTYPE html>.";
export const quirky-doctype = "Quirky doctype. Expected <!DOCTYPE html>.";
export const almost-standards-doctype = "Almost standards mode doctype. Expected <!DOCTYPE html>.";
export const obsolete-doctype = "Obsolete doctype. Expected <!DOCTYPE html>.";
export const expected-doctype-but-got-chars = "Non-space characters found without seeing a doctype first. Expected e.g. <!DOCTYPE html>.";
export const expected-doctype-but-got-start-tag = "Start tag seen without seeing a doctype first. Expected e.g. <!DOCTYPE html>.";
export const expected-doctype-but-got-end-tag = "End tag seen without seeing a doctype first. Expected e.g. <!DOCTYPE html>.";
export const end-tag-after-implied-root = "Unexpected end tag ({name}) after the (implied) root element.";
export const expected-named-closing-tag-but-got-eof = "Unexpected end of file. Expected end tag ({name}).";
export const two-heads-are-not-better-than-one = "Unexpected start tag head in existing head. Ignored.";
export const unexpected-end-tag = "Unexpected end tag ({name}). Ignored.";
export const unexpected-implied-end-tag = "End tag {name} implied, but there were open elements.";
export const unexpected-start-tag-out-of-my-head = "Unexpected start tag ({name}) that can be in head. Moved.";
export const unexpected-start-tag = "Unexpected start tag ({name}).";
export const missing-end-tag = "Missing end tag ({name}).";
export const missing-end-tags = "Missing end tags ({name}).";
export const unexpected-start-tag-implies-end-tag = "Unexpected start tag ({startName}) implies end tag ({endName}).";
export const unexpected-start-tag-treated-as = "Unexpected start tag ({originalName}). Treated as {newName}.";
export const deprecated-tag = "Unexpected start tag {name}. Don't use it!";
export const unexpected-start-tag-ignored = "Unexpected start tag {name}. Ignored.";
export const expected-one-end-tag-but-got-another = "Unexpected end tag ({gotName}). Missing end tag ({expectedName}).";
export const end-tag-too-early = "End tag ({name}) seen too early. Expected other end tag.";
export const end-tag-too-early-named = "Unexpected end tag ({gotName}). Expected end tag ({expectedName}.";
export const end-tag-too-early-ignored = "End tag ({name}) seen too early. Ignored.";
export const adoption-agency-1.1 = "End tag ({name}) violates step 1, paragraph 1 of the adoption agency algorithm.";
export const adoption-agency-1.2 = "End tag ({name}) violates step 1, paragraph 2 of the adoption agency algorithm.";
export const adoption-agency-1.3 = "End tag ({name}) violates step 1, paragraph 3 of the adoption agency algorithm.";
export const adoption-agency-4.4 = "End tag ({name}) violates step 4, paragraph 4 of the adoption agency algorithm.";
export const unexpected-end-tag-treated-as = "Unexpected end tag ({originalName}). Treated as {newName}.";
export const no-end-tag = "This element ({name}) has no end tag.";
export const unexpected-implied-end-tag-in-table = "Unexpected implied end tag ({name}) in the table phase.";
export const unexpected-implied-end-tag-in-table-body = "Unexpected implied end tag ({name}) in the table body phase.";
export const unexpected-char-implies-table-voodoo = "Unexpected non-space characters in table context caused voodoo mode.";
export const unexpected-hidden-input-in-table = "Unexpected input with type hidden in table context.";
export const unexpected-form-in-table = "Unexpected form in table context.";
export const unexpected-start-tag-implies-table-voodoo = "Unexpected start tag ({name}) in table context caused voodoo mode.";
export const unexpected-end-tag-implies-table-voodoo = "Unexpected end tag ({name}) in table context caused voodoo mode.";
export const unexpected-cell-in-table-body = "Unexpected table cell start tag ({name}) in the table body phase.";
export const unexpected-cell-end-tag = "Got table cell end tag ({name}) while required end tags are missing.";
export const unexpected-end-tag-in-table-body = "Unexpected end tag ({name}) in the table body phase. Ignored.";
export const unexpected-implied-end-tag-in-table-row = "Unexpected implied end tag ({name}) in the table row phase.";
export const unexpected-end-tag-in-table-row = "Unexpected end tag ({name}) in the table row phase. Ignored.";
export const unexpected-select-in-select = "Unexpected select start tag in the select phase treated as select end tag.";
export const unexpected-input-in-select = "Unexpected input start tag in the select phase.";
export const unexpected-start-tag-in-select = "Unexpected start tag token ({name}) in the select phase. Ignored.";
export const unexpected-end-tag-in-select = "Unexpected end tag ({name}) in the select phase. Ignored.";
export const unexpected-table-element-start-tag-in-select-in-table = "Unexpected table element start tag ({name}) in the select in table phase.";
export const unexpected-table-element-end-tag-in-select-in-table = "Unexpected table element end tag ({name}) in the select in table phase.";
export const unexpected-char-after-body = "Unexpected non-space characters in the after body phase.";
export const unexpected-start-tag-after-body = "Unexpected start tag token ({name}) in the after body phase.";
export const unexpected-end-tag-after-body = "Unexpected end tag token ({name}) in the after body phase.";
export const unexpected-char-in-frameset = "Unepxected characters in the frameset phase. Characters ignored.";
export const unexpected-start-tag-in-frameset = "Unexpected start tag token ({name}) in the frameset phase. Ignored.";
export const unexpected-frameset-in-frameset-innerhtml = "Unexpected end tag token (frameset in the frameset phase (innerHTML).";
export const unexpected-end-tag-in-frameset = "Unexpected end tag token ({name}) in the frameset phase. Ignored.";
export const unexpected-char-after-frameset = "Unexpected non-space characters in the after frameset phase. Ignored.";
export const unexpected-start-tag-after-frameset = "Unexpected start tag ({name}) in the after frameset phase. Ignored.";
export const unexpected-end-tag-after-frameset = "Unexpected end tag ({name}) in the after frameset phase. Ignored.";
export const expected-eof-but-got-char = "Unexpected non-space characters. Expected end of file.";
export const expected-eof-but-got-start-tag = "Unexpected start tag ({name}). Expected end of file.";
export const expected-eof-but-got-end-tag = "Unexpected end tag ({name}). Expected end of file.";
export const unexpected-end-table-in-caption = "Unexpected end table tag in caption. Generates implied end caption.";
export const end-html-in-innerhtml = "Unexpected html end tag in inner html mode.";
export const eof-in-table = "Unexpected end of file. Expected table content.";
export const eof-in-script = "Unexpected end of file. Expected script content.";
export const non-void-element-with-trailing-solidus = "Trailing solidus not allowed on element {name}.";
export const unexpected-html-element-in-foreign-content = "HTML start tag \"{name}\" in a foreign namespace context.";
export const unexpected-start-tag-in-table = "Unexpected {name}. Expected table content.";
export const Aacute; = "\u00C1";
export const Aacute = "\u00C1";
export const aacute; = "\u00E1";
export const aacute = "\u00E1";
export const Abreve; = "\u0102";
export const abreve; = "\u0103";
export const ac; = "\u223E";
export const acd; = "\u223F";
export const acE; = "\u223E\u0333";
export const Acirc; = "\u00C2";
export const Acirc = "\u00C2";
export const acirc; = "\u00E2";
export const acirc = "\u00E2";
export const acute; = "\u00B4";
export const acute = "\u00B4";
export const Acy; = "\u0410";
export const acy; = "\u0430";
export const AElig; = "\u00C6";
export const AElig = "\u00C6";
export const aelig; = "\u00E6";
export const aelig = "\u00E6";
export const af; = "\u2061";
export const Afr; = "\uD835\uDD04";
export const afr; = "\uD835\uDD1E";
export const Agrave; = "\u00C0";
export const Agrave = "\u00C0";
export const agrave; = "\u00E0";
export const agrave = "\u00E0";
export const alefsym; = "\u2135";
export const aleph; = "\u2135";
export const Alpha; = "\u0391";
export const alpha; = "\u03B1";
export const Amacr; = "\u0100";
export const amacr; = "\u0101";
export const amalg; = "\u2A3F";
export const amp; = "\u0026";
export const amp = "\u0026";
export const AMP; = "\u0026";
export const AMP = "\u0026";
export const andand; = "\u2A55";
export const And; = "\u2A53";
export const and; = "\u2227";
export const andd; = "\u2A5C";
export const andslope; = "\u2A58";
export const andv; = "\u2A5A";
export const ang; = "\u2220";
export const ange; = "\u29A4";
export const angle; = "\u2220";
export const angmsdaa; = "\u29A8";
export const angmsdab; = "\u29A9";
export const angmsdac; = "\u29AA";
export const angmsdad; = "\u29AB";
export const angmsdae; = "\u29AC";
export const angmsdaf; = "\u29AD";
export const angmsdag; = "\u29AE";
export const angmsdah; = "\u29AF";
export const angmsd; = "\u2221";
export const angrt; = "\u221F";
export const angrtvb; = "\u22BE";
export const angrtvbd; = "\u299D";
export const angsph; = "\u2222";
export const angst; = "\u00C5";
export const angzarr; = "\u237C";
export const Aogon; = "\u0104";
export const aogon; = "\u0105";
export const Aopf; = "\uD835\uDD38";
export const aopf; = "\uD835\uDD52";
export const apacir; = "\u2A6F";
export const ap; = "\u2248";
export const apE; = "\u2A70";
export const ape; = "\u224A";
export const apid; = "\u224B";
export const apos; = "\u0027";
export const ApplyFunction; = "\u2061";
export const approx; = "\u2248";
export const approxeq; = "\u224A";
export const Aring; = "\u00C5";
export const Aring = "\u00C5";
export const aring; = "\u00E5";
export const aring = "\u00E5";
export const Ascr; = "\uD835\uDC9C";
export const ascr; = "\uD835\uDCB6";
export const Assign; = "\u2254";
export const ast; = "\u002A";
export const asymp; = "\u2248";
export const asympeq; = "\u224D";
export const Atilde; = "\u00C3";
export const Atilde = "\u00C3";
export const atilde; = "\u00E3";
export const atilde = "\u00E3";
export const Auml; = "\u00C4";
export const Auml = "\u00C4";
export const auml; = "\u00E4";
export const auml = "\u00E4";
export const awconint; = "\u2233";
export const awint; = "\u2A11";
export const backcong; = "\u224C";
export const backepsilon; = "\u03F6";
export const backprime; = "\u2035";
export const backsim; = "\u223D";
export const backsimeq; = "\u22CD";
export const Backslash; = "\u2216";
export const Barv; = "\u2AE7";
export const barvee; = "\u22BD";
export const barwed; = "\u2305";
export const Barwed; = "\u2306";
export const barwedge; = "\u2305";
export const bbrk; = "\u23B5";
export const bbrktbrk; = "\u23B6";
export const bcong; = "\u224C";
export const Bcy; = "\u0411";
export const bcy; = "\u0431";
export const bdquo; = "\u201E";
export const becaus; = "\u2235";
export const because; = "\u2235";
export const Because; = "\u2235";
export const bemptyv; = "\u29B0";
export const bepsi; = "\u03F6";
export const bernou; = "\u212C";
export const Bernoullis; = "\u212C";
export const Beta; = "\u0392";
export const beta; = "\u03B2";
export const beth; = "\u2136";
export const between; = "\u226C";
export const Bfr; = "\uD835\uDD05";
export const bfr; = "\uD835\uDD1F";
export const bigcap; = "\u22C2";
export const bigcirc; = "\u25EF";
export const bigcup; = "\u22C3";
export const bigodot; = "\u2A00";
export const bigoplus; = "\u2A01";
export const bigotimes; = "\u2A02";
export const bigsqcup; = "\u2A06";
export const bigstar; = "\u2605";
export const bigtriangledown; = "\u25BD";
export const bigtriangleup; = "\u25B3";
export const biguplus; = "\u2A04";
export const bigvee; = "\u22C1";
export const bigwedge; = "\u22C0";
export const bkarow; = "\u290D";
export const blacklozenge; = "\u29EB";
export const blacksquare; = "\u25AA";
export const blacktriangle; = "\u25B4";
export const blacktriangledown; = "\u25BE";
export const blacktriangleleft; = "\u25C2";
export const blacktriangleright; = "\u25B8";
export const blank; = "\u2423";
export const blk12; = "\u2592";
export const blk14; = "\u2591";
export const blk34; = "\u2593";
export const block; = "\u2588";
export const bne; = "\u003D\u20E5";
export const bnequiv; = "\u2261\u20E5";
export const bNot; = "\u2AED";
export const bnot; = "\u2310";
export const Bopf; = "\uD835\uDD39";
export const bopf; = "\uD835\uDD53";
export const bot; = "\u22A5";
export const bottom; = "\u22A5";
export const bowtie; = "\u22C8";
export const boxbox; = "\u29C9";
export const boxdl; = "\u2510";
export const boxdL; = "\u2555";
export const boxDl; = "\u2556";
export const boxDL; = "\u2557";
export const boxdr; = "\u250C";
export const boxdR; = "\u2552";
export const boxDr; = "\u2553";
export const boxDR; = "\u2554";
export const boxh; = "\u2500";
export const boxH; = "\u2550";
export const boxhd; = "\u252C";
export const boxHd; = "\u2564";
export const boxhD; = "\u2565";
export const boxHD; = "\u2566";
export const boxhu; = "\u2534";
export const boxHu; = "\u2567";
export const boxhU; = "\u2568";
export const boxHU; = "\u2569";
export const boxminus; = "\u229F";
export const boxplus; = "\u229E";
export const boxtimes; = "\u22A0";
export const boxul; = "\u2518";
export const boxuL; = "\u255B";
export const boxUl; = "\u255C";
export const boxUL; = "\u255D";
export const boxur; = "\u2514";
export const boxuR; = "\u2558";
export const boxUr; = "\u2559";
export const boxUR; = "\u255A";
export const boxv; = "\u2502";
export const boxV; = "\u2551";
export const boxvh; = "\u253C";
export const boxvH; = "\u256A";
export const boxVh; = "\u256B";
export const boxVH; = "\u256C";
export const boxvl; = "\u2524";
export const boxvL; = "\u2561";
export const boxVl; = "\u2562";
export const boxVL; = "\u2563";
export const boxvr; = "\u251C";
export const boxvR; = "\u255E";
export const boxVr; = "\u255F";
export const boxVR; = "\u2560";
export const bprime; = "\u2035";
export const breve; = "\u02D8";
export const Breve; = "\u02D8";
export const brvbar; = "\u00A6";
export const brvbar = "\u00A6";
export const bscr; = "\uD835\uDCB7";
export const Bscr; = "\u212C";
export const bsemi; = "\u204F";
export const bsim; = "\u223D";
export const bsime; = "\u22CD";
export const bsolb; = "\u29C5";
export const bsol; = "\u005C";
export const bsolhsub; = "\u27C8";
export const bull; = "\u2022";
export const bullet; = "\u2022";
export const bump; = "\u224E";
export const bumpE; = "\u2AAE";
export const bumpe; = "\u224F";
export const Bumpeq; = "\u224E";
export const bumpeq; = "\u224F";
export const Cacute; = "\u0106";
export const cacute; = "\u0107";
export const capand; = "\u2A44";
export const capbrcup; = "\u2A49";
export const capcap; = "\u2A4B";
export const cap; = "\u2229";
export const Cap; = "\u22D2";
export const capcup; = "\u2A47";
export const capdot; = "\u2A40";
export const CapitalDifferentialD; = "\u2145";
export const caps; = "\u2229\uFE00";
export const caret; = "\u2041";
export const caron; = "\u02C7";
export const Cayleys; = "\u212D";
export const ccaps; = "\u2A4D";
export const Ccaron; = "\u010C";
export const ccaron; = "\u010D";
export const Ccedil; = "\u00C7";
export const Ccedil = "\u00C7";
export const ccedil; = "\u00E7";
export const ccedil = "\u00E7";
export const Ccirc; = "\u0108";
export const ccirc; = "\u0109";
export const Cconint; = "\u2230";
export const ccups; = "\u2A4C";
export const ccupssm; = "\u2A50";
export const Cdot; = "\u010A";
export const cdot; = "\u010B";
export const cedil; = "\u00B8";
export const cedil = "\u00B8";
export const Cedilla; = "\u00B8";
export const cemptyv; = "\u29B2";
export const cent; = "\u00A2";
export const cent = "\u00A2";
export const centerdot; = "\u00B7";
export const CenterDot; = "\u00B7";
export const cfr; = "\uD835\uDD20";
export const Cfr; = "\u212D";
export const CHcy; = "\u0427";
export const chcy; = "\u0447";
export const check; = "\u2713";
export const checkmark; = "\u2713";
export const Chi; = "\u03A7";
export const chi; = "\u03C7";
export const circ; = "\u02C6";
export const circeq; = "\u2257";
export const circlearrowleft; = "\u21BA";
export const circlearrowright; = "\u21BB";
export const circledast; = "\u229B";
export const circledcirc; = "\u229A";
export const circleddash; = "\u229D";
export const CircleDot; = "\u2299";
export const circledR; = "\u00AE";
export const circledS; = "\u24C8";
export const CircleMinus; = "\u2296";
export const CirclePlus; = "\u2295";
export const CircleTimes; = "\u2297";
export const cir; = "\u25CB";
export const cirE; = "\u29C3";
export const cire; = "\u2257";
export const cirfnint; = "\u2A10";
export const cirmid; = "\u2AEF";
export const cirscir; = "\u29C2";
export const ClockwiseContourIntegral; = "\u2232";
export const CloseCurlyDoubleQuote; = "\u201D";
export const CloseCurlyQuote; = "\u2019";
export const clubs; = "\u2663";
export const clubsuit; = "\u2663";
export const colon; = "\u003A";
export const Colon; = "\u2237";
export const Colone; = "\u2A74";
export const colone; = "\u2254";
export const coloneq; = "\u2254";
export const comma; = "\u002C";
export const commat; = "\u0040";
export const comp; = "\u2201";
export const compfn; = "\u2218";
export const complement; = "\u2201";
export const complexes; = "\u2102";
export const cong; = "\u2245";
export const congdot; = "\u2A6D";
export const Congruent; = "\u2261";
export const conint; = "\u222E";
export const Conint; = "\u222F";
export const ContourIntegral; = "\u222E";
export const copf; = "\uD835\uDD54";
export const Copf; = "\u2102";
export const coprod; = "\u2210";
export const Coproduct; = "\u2210";
export const copy; = "\u00A9";
export const copy = "\u00A9";
export const COPY; = "\u00A9";
export const COPY = "\u00A9";
export const copysr; = "\u2117";
export const CounterClockwiseContourIntegral; = "\u2233";
export const crarr; = "\u21B5";
export const cross; = "\u2717";
export const Cross; = "\u2A2F";
export const Cscr; = "\uD835\uDC9E";
export const cscr; = "\uD835\uDCB8";
export const csub; = "\u2ACF";
export const csube; = "\u2AD1";
export const csup; = "\u2AD0";
export const csupe; = "\u2AD2";
export const ctdot; = "\u22EF";
export const cudarrl; = "\u2938";
export const cudarrr; = "\u2935";
export const cuepr; = "\u22DE";
export const cuesc; = "\u22DF";
export const cularr; = "\u21B6";
export const cularrp; = "\u293D";
export const cupbrcap; = "\u2A48";
export const cupcap; = "\u2A46";
export const CupCap; = "\u224D";
export const cup; = "\u222A";
export const Cup; = "\u22D3";
export const cupcup; = "\u2A4A";
export const cupdot; = "\u228D";
export const cupor; = "\u2A45";
export const cups; = "\u222A\uFE00";
export const curarr; = "\u21B7";
export const curarrm; = "\u293C";
export const curlyeqprec; = "\u22DE";
export const curlyeqsucc; = "\u22DF";
export const curlyvee; = "\u22CE";
export const curlywedge; = "\u22CF";
export const curren; = "\u00A4";
export const curren = "\u00A4";
export const curvearrowleft; = "\u21B6";
export const curvearrowright; = "\u21B7";
export const cuvee; = "\u22CE";
export const cuwed; = "\u22CF";
export const cwconint; = "\u2232";
export const cwint; = "\u2231";
export const cylcty; = "\u232D";
export const dagger; = "\u2020";
export const Dagger; = "\u2021";
export const daleth; = "\u2138";
export const darr; = "\u2193";
export const Darr; = "\u21A1";
export const dArr; = "\u21D3";
export const dash; = "\u2010";
export const Dashv; = "\u2AE4";
export const dashv; = "\u22A3";
export const dbkarow; = "\u290F";
export const dblac; = "\u02DD";
export const Dcaron; = "\u010E";
export const dcaron; = "\u010F";
export const Dcy; = "\u0414";
export const dcy; = "\u0434";
export const ddagger; = "\u2021";
export const ddarr; = "\u21CA";
export const DD; = "\u2145";
export const dd; = "\u2146";
export const DDotrahd; = "\u2911";
export const ddotseq; = "\u2A77";
export const deg; = "\u00B0";
export const deg = "\u00B0";
export const Del; = "\u2207";
export const Delta; = "\u0394";
export const delta; = "\u03B4";
export const demptyv; = "\u29B1";
export const dfisht; = "\u297F";
export const Dfr; = "\uD835\uDD07";
export const dfr; = "\uD835\uDD21";
export const dHar; = "\u2965";
export const dharl; = "\u21C3";
export const dharr; = "\u21C2";
export const DiacriticalAcute; = "\u00B4";
export const DiacriticalDot; = "\u02D9";
export const DiacriticalDoubleAcute; = "\u02DD";
export const DiacriticalGrave; = "\u0060";
export const DiacriticalTilde; = "\u02DC";
export const diam; = "\u22C4";
export const diamond; = "\u22C4";
export const Diamond; = "\u22C4";
export const diamondsuit; = "\u2666";
export const diams; = "\u2666";
export const die; = "\u00A8";
export const DifferentialD; = "\u2146";
export const digamma; = "\u03DD";
export const disin; = "\u22F2";
export const div; = "\u00F7";
export const divide; = "\u00F7";
export const divide = "\u00F7";
export const divideontimes; = "\u22C7";
export const divonx; = "\u22C7";
export const DJcy; = "\u0402";
export const djcy; = "\u0452";
export const dlcorn; = "\u231E";
export const dlcrop; = "\u230D";
export const dollar; = "\u0024";
export const Dopf; = "\uD835\uDD3B";
export const dopf; = "\uD835\uDD55";
export const Dot; = "\u00A8";
export const dot; = "\u02D9";
export const DotDot; = "\u20DC";
export const doteq; = "\u2250";
export const doteqdot; = "\u2251";
export const DotEqual; = "\u2250";
export const dotminus; = "\u2238";
export const dotplus; = "\u2214";
export const dotsquare; = "\u22A1";
export const doublebarwedge; = "\u2306";
export const DoubleContourIntegral; = "\u222F";
export const DoubleDot; = "\u00A8";
export const DoubleDownArrow; = "\u21D3";
export const DoubleLeftArrow; = "\u21D0";
export const DoubleLeftRightArrow; = "\u21D4";
export const DoubleLeftTee; = "\u2AE4";
export const DoubleLongLeftArrow; = "\u27F8";
export const DoubleLongLeftRightArrow; = "\u27FA";
export const DoubleLongRightArrow; = "\u27F9";
export const DoubleRightArrow; = "\u21D2";
export const DoubleRightTee; = "\u22A8";
export const DoubleUpArrow; = "\u21D1";
export const DoubleUpDownArrow; = "\u21D5";
export const DoubleVerticalBar; = "\u2225";
export const DownArrowBar; = "\u2913";
export const downarrow; = "\u2193";
export const DownArrow; = "\u2193";
export const Downarrow; = "\u21D3";
export const DownArrowUpArrow; = "\u21F5";
export const DownBreve; = "\u0311";
export const downdownarrows; = "\u21CA";
export const downharpoonleft; = "\u21C3";
export const downharpoonright; = "\u21C2";
export const DownLeftRightVector; = "\u2950";
export const DownLeftTeeVector; = "\u295E";
export const DownLeftVectorBar; = "\u2956";
export const DownLeftVector; = "\u21BD";
export const DownRightTeeVector; = "\u295F";
export const DownRightVectorBar; = "\u2957";
export const DownRightVector; = "\u21C1";
export const DownTeeArrow; = "\u21A7";
export const DownTee; = "\u22A4";
export const drbkarow; = "\u2910";
export const drcorn; = "\u231F";
export const drcrop; = "\u230C";
export const Dscr; = "\uD835\uDC9F";
export const dscr; = "\uD835\uDCB9";
export const DScy; = "\u0405";
export const dscy; = "\u0455";
export const dsol; = "\u29F6";
export const Dstrok; = "\u0110";
export const dstrok; = "\u0111";
export const dtdot; = "\u22F1";
export const dtri; = "\u25BF";
export const dtrif; = "\u25BE";
export const duarr; = "\u21F5";
export const duhar; = "\u296F";
export const dwangle; = "\u29A6";
export const DZcy; = "\u040F";
export const dzcy; = "\u045F";
export const dzigrarr; = "\u27FF";
export const Eacute; = "\u00C9";
export const Eacute = "\u00C9";
export const eacute; = "\u00E9";
export const eacute = "\u00E9";
export const easter; = "\u2A6E";
export const Ecaron; = "\u011A";
export const ecaron; = "\u011B";
export const Ecirc; = "\u00CA";
export const Ecirc = "\u00CA";
export const ecirc; = "\u00EA";
export const ecirc = "\u00EA";
export const ecir; = "\u2256";
export const ecolon; = "\u2255";
export const Ecy; = "\u042D";
export const ecy; = "\u044D";
export const eDDot; = "\u2A77";
export const Edot; = "\u0116";
export const edot; = "\u0117";
export const eDot; = "\u2251";
export const ee; = "\u2147";
export const efDot; = "\u2252";
export const Efr; = "\uD835\uDD08";
export const efr; = "\uD835\uDD22";
export const eg; = "\u2A9A";
export const Egrave; = "\u00C8";
export const Egrave = "\u00C8";
export const egrave; = "\u00E8";
export const egrave = "\u00E8";
export const egs; = "\u2A96";
export const egsdot; = "\u2A98";
export const el; = "\u2A99";
export const Element; = "\u2208";
export const elinters; = "\u23E7";
export const ell; = "\u2113";
export const els; = "\u2A95";
export const elsdot; = "\u2A97";
export const Emacr; = "\u0112";
export const emacr; = "\u0113";
export const empty; = "\u2205";
export const emptyset; = "\u2205";
export const EmptySmallSquare; = "\u25FB";
export const emptyv; = "\u2205";
export const EmptyVerySmallSquare; = "\u25AB";
export const emsp13; = "\u2004";
export const emsp14; = "\u2005";
export const emsp; = "\u2003";
export const ENG; = "\u014A";
export const eng; = "\u014B";
export const ensp; = "\u2002";
export const Eogon; = "\u0118";
export const eogon; = "\u0119";
export const Eopf; = "\uD835\uDD3C";
export const eopf; = "\uD835\uDD56";
export const epar; = "\u22D5";
export const eparsl; = "\u29E3";
export const eplus; = "\u2A71";
export const epsi; = "\u03B5";
export const Epsilon; = "\u0395";
export const epsilon; = "\u03B5";
export const epsiv; = "\u03F5";
export const eqcirc; = "\u2256";
export const eqcolon; = "\u2255";
export const eqsim; = "\u2242";
export const eqslantgtr; = "\u2A96";
export const eqslantless; = "\u2A95";
export const Equal; = "\u2A75";
export const equals; = "\u003D";
export const EqualTilde; = "\u2242";
export const equest; = "\u225F";
export const Equilibrium; = "\u21CC";
export const equiv; = "\u2261";
export const equivDD; = "\u2A78";
export const eqvparsl; = "\u29E5";
export const erarr; = "\u2971";
export const erDot; = "\u2253";
export const escr; = "\u212F";
export const Escr; = "\u2130";
export const esdot; = "\u2250";
export const Esim; = "\u2A73";
export const esim; = "\u2242";
export const Eta; = "\u0397";
export const eta; = "\u03B7";
export const ETH; = "\u00D0";
export const ETH = "\u00D0";
export const eth; = "\u00F0";
export const eth = "\u00F0";
export const Euml; = "\u00CB";
export const Euml = "\u00CB";
export const euml; = "\u00EB";
export const euml = "\u00EB";
export const euro; = "\u20AC";
export const excl; = "\u0021";
export const exist; = "\u2203";
export const Exists; = "\u2203";
export const expectation; = "\u2130";
export const exponentiale; = "\u2147";
export const ExponentialE; = "\u2147";
export const fallingdotseq; = "\u2252";
export const Fcy; = "\u0424";
export const fcy; = "\u0444";
export const female; = "\u2640";
export const ffilig; = "\uFB03";
export const fflig; = "\uFB00";
export const ffllig; = "\uFB04";
export const Ffr; = "\uD835\uDD09";
export const ffr; = "\uD835\uDD23";
export const filig; = "\uFB01";
export const FilledSmallSquare; = "\u25FC";
export const FilledVerySmallSquare; = "\u25AA";
export const fjlig; = "\u0066\u006A";
export const flat; = "\u266D";
export const fllig; = "\uFB02";
export const fltns; = "\u25B1";
export const fnof; = "\u0192";
export const Fopf; = "\uD835\uDD3D";
export const fopf; = "\uD835\uDD57";
export const forall; = "\u2200";
export const ForAll; = "\u2200";
export const fork; = "\u22D4";
export const forkv; = "\u2AD9";
export const Fouriertrf; = "\u2131";
export const fpartint; = "\u2A0D";
export const frac12; = "\u00BD";
export const frac12 = "\u00BD";
export const frac13; = "\u2153";
export const frac14; = "\u00BC";
export const frac14 = "\u00BC";
export const frac15; = "\u2155";
export const frac16; = "\u2159";
export const frac18; = "\u215B";
export const frac23; = "\u2154";
export const frac25; = "\u2156";
export const frac34; = "\u00BE";
export const frac34 = "\u00BE";
export const frac35; = "\u2157";
export const frac38; = "\u215C";
export const frac45; = "\u2158";
export const frac56; = "\u215A";
export const frac58; = "\u215D";
export const frac78; = "\u215E";
export const frasl; = "\u2044";
export const frown; = "\u2322";
export const fscr; = "\uD835\uDCBB";
export const Fscr; = "\u2131";
export const gacute; = "\u01F5";
export const Gamma; = "\u0393";
export const gamma; = "\u03B3";
export const Gammad; = "\u03DC";
export const gammad; = "\u03DD";
export const gap; = "\u2A86";
export const Gbreve; = "\u011E";
export const gbreve; = "\u011F";
export const Gcedil; = "\u0122";
export const Gcirc; = "\u011C";
export const gcirc; = "\u011D";
export const Gcy; = "\u0413";
export const gcy; = "\u0433";
export const Gdot; = "\u0120";
export const gdot; = "\u0121";
export const ge; = "\u2265";
export const gE; = "\u2267";
export const gEl; = "\u2A8C";
export const gel; = "\u22DB";
export const geq; = "\u2265";
export const geqq; = "\u2267";
export const geqslant; = "\u2A7E";
export const gescc; = "\u2AA9";
export const ges; = "\u2A7E";
export const gesdot; = "\u2A80";
export const gesdoto; = "\u2A82";
export const gesdotol; = "\u2A84";
export const gesl; = "\u22DB\uFE00";
export const gesles; = "\u2A94";
export const Gfr; = "\uD835\uDD0A";
export const gfr; = "\uD835\uDD24";
export const gg; = "\u226B";
export const Gg; = "\u22D9";
export const ggg; = "\u22D9";
export const gimel; = "\u2137";
export const GJcy; = "\u0403";
export const gjcy; = "\u0453";
export const gla; = "\u2AA5";
export const gl; = "\u2277";
export const glE; = "\u2A92";
export const glj; = "\u2AA4";
export const gnap; = "\u2A8A";
export const gnapprox; = "\u2A8A";
export const gne; = "\u2A88";
export const gnE; = "\u2269";
export const gneq; = "\u2A88";
export const gneqq; = "\u2269";
export const gnsim; = "\u22E7";
export const Gopf; = "\uD835\uDD3E";
export const gopf; = "\uD835\uDD58";
export const grave; = "\u0060";
export const GreaterEqual; = "\u2265";
export const GreaterEqualLess; = "\u22DB";
export const GreaterFullEqual; = "\u2267";
export const GreaterGreater; = "\u2AA2";
export const GreaterLess; = "\u2277";
export const GreaterSlantEqual; = "\u2A7E";
export const GreaterTilde; = "\u2273";
export const Gscr; = "\uD835\uDCA2";
export const gscr; = "\u210A";
export const gsim; = "\u2273";
export const gsime; = "\u2A8E";
export const gsiml; = "\u2A90";
export const gtcc; = "\u2AA7";
export const gtcir; = "\u2A7A";
export const gt; = "\u003E";
export const gt = "\u003E";
export const GT; = "\u003E";
export const GT = "\u003E";
export const Gt; = "\u226B";
export const gtdot; = "\u22D7";
export const gtlPar; = "\u2995";
export const gtquest; = "\u2A7C";
export const gtrapprox; = "\u2A86";
export const gtrarr; = "\u2978";
export const gtrdot; = "\u22D7";
export const gtreqless; = "\u22DB";
export const gtreqqless; = "\u2A8C";
export const gtrless; = "\u2277";
export const gtrsim; = "\u2273";
export const gvertneqq; = "\u2269\uFE00";
export const gvnE; = "\u2269\uFE00";
export const Hacek; = "\u02C7";
export const hairsp; = "\u200A";
export const half; = "\u00BD";
export const hamilt; = "\u210B";
export const HARDcy; = "\u042A";
export const hardcy; = "\u044A";
export const harrcir; = "\u2948";
export const harr; = "\u2194";
export const hArr; = "\u21D4";
export const harrw; = "\u21AD";
export const Hat; = "\u005E";
export const hbar; = "\u210F";
export const Hcirc; = "\u0124";
export const hcirc; = "\u0125";
export const hearts; = "\u2665";
export const heartsuit; = "\u2665";
export const hellip; = "\u2026";
export const hercon; = "\u22B9";
export const hfr; = "\uD835\uDD25";
export const Hfr; = "\u210C";
export const HilbertSpace; = "\u210B";
export const hksearow; = "\u2925";
export const hkswarow; = "\u2926";
export const hoarr; = "\u21FF";
export const homtht; = "\u223B";
export const hookleftarrow; = "\u21A9";
export const hookrightarrow; = "\u21AA";
export const hopf; = "\uD835\uDD59";
export const Hopf; = "\u210D";
export const horbar; = "\u2015";
export const HorizontalLine; = "\u2500";
export const hscr; = "\uD835\uDCBD";
export const Hscr; = "\u210B";
export const hslash; = "\u210F";
export const Hstrok; = "\u0126";
export const hstrok; = "\u0127";
export const HumpDownHump; = "\u224E";
export const HumpEqual; = "\u224F";
export const hybull; = "\u2043";
export const hyphen; = "\u2010";
export const Iacute; = "\u00CD";
export const Iacute = "\u00CD";
export const iacute; = "\u00ED";
export const iacute = "\u00ED";
export const ic; = "\u2063";
export const Icirc; = "\u00CE";
export const Icirc = "\u00CE";
export const icirc; = "\u00EE";
export const icirc = "\u00EE";
export const Icy; = "\u0418";
export const icy; = "\u0438";
export const Idot; = "\u0130";
export const IEcy; = "\u0415";
export const iecy; = "\u0435";
export const iexcl; = "\u00A1";
export const iexcl = "\u00A1";
export const iff; = "\u21D4";
export const ifr; = "\uD835\uDD26";
export const Ifr; = "\u2111";
export const Igrave; = "\u00CC";
export const Igrave = "\u00CC";
export const igrave; = "\u00EC";
export const igrave = "\u00EC";
export const ii; = "\u2148";
export const iiiint; = "\u2A0C";
export const iiint; = "\u222D";
export const iinfin; = "\u29DC";
export const iiota; = "\u2129";
export const IJlig; = "\u0132";
export const ijlig; = "\u0133";
export const Imacr; = "\u012A";
export const imacr; = "\u012B";
export const image; = "\u2111";
export const ImaginaryI; = "\u2148";
export const imagline; = "\u2110";
export const imagpart; = "\u2111";
export const imath; = "\u0131";
export const Im; = "\u2111";
export const imof; = "\u22B7";
export const imped; = "\u01B5";
export const Implies; = "\u21D2";
export const incare; = "\u2105";
export const in; = "\u2208";
export const infin; = "\u221E";
export const infintie; = "\u29DD";
export const inodot; = "\u0131";
export const intcal; = "\u22BA";
export const int; = "\u222B";
export const Int; = "\u222C";
export const integers; = "\u2124";
export const Integral; = "\u222B";
export const intercal; = "\u22BA";
export const Intersection; = "\u22C2";
export const intlarhk; = "\u2A17";
export const intprod; = "\u2A3C";
export const InvisibleComma; = "\u2063";
export const InvisibleTimes; = "\u2062";
export const IOcy; = "\u0401";
export const iocy; = "\u0451";
export const Iogon; = "\u012E";
export const iogon; = "\u012F";
export const Iopf; = "\uD835\uDD40";
export const iopf; = "\uD835\uDD5A";
export const Iota; = "\u0399";
export const iota; = "\u03B9";
export const iprod; = "\u2A3C";
export const iquest; = "\u00BF";
export const iquest = "\u00BF";
export const iscr; = "\uD835\uDCBE";
export const Iscr; = "\u2110";
export const isin; = "\u2208";
export const isindot; = "\u22F5";
export const isinE; = "\u22F9";
export const isins; = "\u22F4";
export const isinsv; = "\u22F3";
export const isinv; = "\u2208";
export const it; = "\u2062";
export const Itilde; = "\u0128";
export const itilde; = "\u0129";
export const Iukcy; = "\u0406";
export const iukcy; = "\u0456";
export const Iuml; = "\u00CF";
export const Iuml = "\u00CF";
export const iuml; = "\u00EF";
export const iuml = "\u00EF";
export const Jcirc; = "\u0134";
export const jcirc; = "\u0135";
export const Jcy; = "\u0419";
export const jcy; = "\u0439";
export const Jfr; = "\uD835\uDD0D";
export const jfr; = "\uD835\uDD27";
export const jmath; = "\u0237";
export const Jopf; = "\uD835\uDD41";
export const jopf; = "\uD835\uDD5B";
export const Jscr; = "\uD835\uDCA5";
export const jscr; = "\uD835\uDCBF";
export const Jsercy; = "\u0408";
export const jsercy; = "\u0458";
export const Jukcy; = "\u0404";
export const jukcy; = "\u0454";
export const Kappa; = "\u039A";
export const kappa; = "\u03BA";
export const kappav; = "\u03F0";
export const Kcedil; = "\u0136";
export const kcedil; = "\u0137";
export const Kcy; = "\u041A";
export const kcy; = "\u043A";
export const Kfr; = "\uD835\uDD0E";
export const kfr; = "\uD835\uDD28";
export const kgreen; = "\u0138";
export const KHcy; = "\u0425";
export const khcy; = "\u0445";
export const KJcy; = "\u040C";
export const kjcy; = "\u045C";
export const Kopf; = "\uD835\uDD42";
export const kopf; = "\uD835\uDD5C";
export const Kscr; = "\uD835\uDCA6";
export const kscr; = "\uD835\uDCC0";
export const lAarr; = "\u21DA";
export const Lacute; = "\u0139";
export const lacute; = "\u013A";
export const laemptyv; = "\u29B4";
export const lagran; = "\u2112";
export const Lambda; = "\u039B";
export const lambda; = "\u03BB";
export const lang; = "\u27E8";
export const Lang; = "\u27EA";
export const langd; = "\u2991";
export const langle; = "\u27E8";
export const lap; = "\u2A85";
export const Laplacetrf; = "\u2112";
export const laquo; = "\u00AB";
export const laquo = "\u00AB";
export const larrb; = "\u21E4";
export const larrbfs; = "\u291F";
export const larr; = "\u2190";
export const Larr; = "\u219E";
export const lArr; = "\u21D0";
export const larrfs; = "\u291D";
export const larrhk; = "\u21A9";
export const larrlp; = "\u21AB";
export const larrpl; = "\u2939";
export const larrsim; = "\u2973";
export const larrtl; = "\u21A2";
export const latail; = "\u2919";
export const lAtail; = "\u291B";
export const lat; = "\u2AAB";
export const late; = "\u2AAD";
export const lates; = "\u2AAD\uFE00";
export const lbarr; = "\u290C";
export const lBarr; = "\u290E";
export const lbbrk; = "\u2772";
export const lbrace; = "\u007B";
export const lbrack; = "\u005B";
export const lbrke; = "\u298B";
export const lbrksld; = "\u298F";
export const lbrkslu; = "\u298D";
export const Lcaron; = "\u013D";
export const lcaron; = "\u013E";
export const Lcedil; = "\u013B";
export const lcedil; = "\u013C";
export const lceil; = "\u2308";
export const lcub; = "\u007B";
export const Lcy; = "\u041B";
export const lcy; = "\u043B";
export const ldca; = "\u2936";
export const ldquo; = "\u201C";
export const ldquor; = "\u201E";
export const ldrdhar; = "\u2967";
export const ldrushar; = "\u294B";
export const ldsh; = "\u21B2";
export const le; = "\u2264";
export const lE; = "\u2266";
export const LeftAngleBracket; = "\u27E8";
export const LeftArrowBar; = "\u21E4";
export const leftarrow; = "\u2190";
export const LeftArrow; = "\u2190";
export const Leftarrow; = "\u21D0";
export const LeftArrowRightArrow; = "\u21C6";
export const leftarrowtail; = "\u21A2";
export const LeftCeiling; = "\u2308";
export const LeftDoubleBracket; = "\u27E6";
export const LeftDownTeeVector; = "\u2961";
export const LeftDownVectorBar; = "\u2959";
export const LeftDownVector; = "\u21C3";
export const LeftFloor; = "\u230A";
export const leftharpoondown; = "\u21BD";
export const leftharpoonup; = "\u21BC";
export const leftleftarrows; = "\u21C7";
export const leftrightarrow; = "\u2194";
export const LeftRightArrow; = "\u2194";
export const Leftrightarrow; = "\u21D4";
export const leftrightarrows; = "\u21C6";
export const leftrightharpoons; = "\u21CB";
export const leftrightsquigarrow; = "\u21AD";
export const LeftRightVector; = "\u294E";
export const LeftTeeArrow; = "\u21A4";
export const LeftTee; = "\u22A3";
export const LeftTeeVector; = "\u295A";
export const leftthreetimes; = "\u22CB";
export const LeftTriangleBar; = "\u29CF";
export const LeftTriangle; = "\u22B2";
export const LeftTriangleEqual; = "\u22B4";
export const LeftUpDownVector; = "\u2951";
export const LeftUpTeeVector; = "\u2960";
export const LeftUpVectorBar; = "\u2958";
export const LeftUpVector; = "\u21BF";
export const LeftVectorBar; = "\u2952";
export const LeftVector; = "\u21BC";
export const lEg; = "\u2A8B";
export const leg; = "\u22DA";
export const leq; = "\u2264";
export const leqq; = "\u2266";
export const leqslant; = "\u2A7D";
export const lescc; = "\u2AA8";
export const les; = "\u2A7D";
export const lesdot; = "\u2A7F";
export const lesdoto; = "\u2A81";
export const lesdotor; = "\u2A83";
export const lesg; = "\u22DA\uFE00";
export const lesges; = "\u2A93";
export const lessapprox; = "\u2A85";
export const lessdot; = "\u22D6";
export const lesseqgtr; = "\u22DA";
export const lesseqqgtr; = "\u2A8B";
export const LessEqualGreater; = "\u22DA";
export const LessFullEqual; = "\u2266";
export const LessGreater; = "\u2276";
export const lessgtr; = "\u2276";
export const LessLess; = "\u2AA1";
export const lesssim; = "\u2272";
export const LessSlantEqual; = "\u2A7D";
export const LessTilde; = "\u2272";
export const lfisht; = "\u297C";
export const lfloor; = "\u230A";
export const Lfr; = "\uD835\uDD0F";
export const lfr; = "\uD835\uDD29";
export const lg; = "\u2276";
export const lgE; = "\u2A91";
export const lHar; = "\u2962";
export const lhard; = "\u21BD";
export const lharu; = "\u21BC";
export const lharul; = "\u296A";
export const lhblk; = "\u2584";
export const LJcy; = "\u0409";
export const ljcy; = "\u0459";
export const llarr; = "\u21C7";
export const ll; = "\u226A";
export const Ll; = "\u22D8";
export const llcorner; = "\u231E";
export const Lleftarrow; = "\u21DA";
export const llhard; = "\u296B";
export const lltri; = "\u25FA";
export const Lmidot; = "\u013F";
export const lmidot; = "\u0140";
export const lmoustache; = "\u23B0";
export const lmoust; = "\u23B0";
export const lnap; = "\u2A89";
export const lnapprox; = "\u2A89";
export const lne; = "\u2A87";
export const lnE; = "\u2268";
export const lneq; = "\u2A87";
export const lneqq; = "\u2268";
export const lnsim; = "\u22E6";
export const loang; = "\u27EC";
export const loarr; = "\u21FD";
export const lobrk; = "\u27E6";
export const longleftarrow; = "\u27F5";
export const LongLeftArrow; = "\u27F5";
export const Longleftarrow; = "\u27F8";
export const longleftrightarrow; = "\u27F7";
export const LongLeftRightArrow; = "\u27F7";
export const Longleftrightarrow; = "\u27FA";
export const longmapsto; = "\u27FC";
export const longrightarrow; = "\u27F6";
export const LongRightArrow; = "\u27F6";
export const Longrightarrow; = "\u27F9";
export const looparrowleft; = "\u21AB";
export const looparrowright; = "\u21AC";
export const lopar; = "\u2985";
export const Lopf; = "\uD835\uDD43";
export const lopf; = "\uD835\uDD5D";
export const loplus; = "\u2A2D";
export const lotimes; = "\u2A34";
export const lowast; = "\u2217";
export const lowbar; = "\u005F";
export const LowerLeftArrow; = "\u2199";
export const LowerRightArrow; = "\u2198";
export const loz; = "\u25CA";
export const lozenge; = "\u25CA";
export const lozf; = "\u29EB";
export const lpar; = "\u0028";
export const lparlt; = "\u2993";
export const lrarr; = "\u21C6";
export const lrcorner; = "\u231F";
export const lrhar; = "\u21CB";
export const lrhard; = "\u296D";
export const lrm; = "\u200E";
export const lrtri; = "\u22BF";
export const lsaquo; = "\u2039";
export const lscr; = "\uD835\uDCC1";
export const Lscr; = "\u2112";
export const lsh; = "\u21B0";
export const Lsh; = "\u21B0";
export const lsim; = "\u2272";
export const lsime; = "\u2A8D";
export const lsimg; = "\u2A8F";
export const lsqb; = "\u005B";
export const lsquo; = "\u2018";
export const lsquor; = "\u201A";
export const Lstrok; = "\u0141";
export const lstrok; = "\u0142";
export const ltcc; = "\u2AA6";
export const ltcir; = "\u2A79";
export const lt; = "\u003C";
export const lt = "\u003C";
export const LT; = "\u003C";
export const LT = "\u003C";
export const Lt; = "\u226A";
export const ltdot; = "\u22D6";
export const lthree; = "\u22CB";
export const ltimes; = "\u22C9";
export const ltlarr; = "\u2976";
export const ltquest; = "\u2A7B";
export const ltri; = "\u25C3";
export const ltrie; = "\u22B4";
export const ltrif; = "\u25C2";
export const ltrPar; = "\u2996";
export const lurdshar; = "\u294A";
export const luruhar; = "\u2966";
export const lvertneqq; = "\u2268\uFE00";
export const lvnE; = "\u2268\uFE00";
export const macr; = "\u00AF";
export const macr = "\u00AF";
export const male; = "\u2642";
export const malt; = "\u2720";
export const maltese; = "\u2720";
export const Map; = "\u2905";
export const map; = "\u21A6";
export const mapsto; = "\u21A6";
export const mapstodown; = "\u21A7";
export const mapstoleft; = "\u21A4";
export const mapstoup; = "\u21A5";
export const marker; = "\u25AE";
export const mcomma; = "\u2A29";
export const Mcy; = "\u041C";
export const mcy; = "\u043C";
export const mdash; = "\u2014";
export const mDDot; = "\u223A";
export const measuredangle; = "\u2221";
export const MediumSpace; = "\u205F";
export const Mellintrf; = "\u2133";
export const Mfr; = "\uD835\uDD10";
export const mfr; = "\uD835\uDD2A";
export const mho; = "\u2127";
export const micro; = "\u00B5";
export const micro = "\u00B5";
export const midast; = "\u002A";
export const midcir; = "\u2AF0";
export const mid; = "\u2223";
export const middot; = "\u00B7";
export const middot = "\u00B7";
export const minusb; = "\u229F";
export const minus; = "\u2212";
export const minusd; = "\u2238";
export const minusdu; = "\u2A2A";
export const MinusPlus; = "\u2213";
export const mlcp; = "\u2ADB";
export const mldr; = "\u2026";
export const mnplus; = "\u2213";
export const models; = "\u22A7";
export const Mopf; = "\uD835\uDD44";
export const mopf; = "\uD835\uDD5E";
export const mp; = "\u2213";
export const mscr; = "\uD835\uDCC2";
export const Mscr; = "\u2133";
export const mstpos; = "\u223E";
export const Mu; = "\u039C";
export const mu; = "\u03BC";
export const multimap; = "\u22B8";
export const mumap; = "\u22B8";
export const nabla; = "\u2207";
export const Nacute; = "\u0143";
export const nacute; = "\u0144";
export const nang; = "\u2220\u20D2";
export const nap; = "\u2249";
export const napE; = "\u2A70\u0338";
export const napid; = "\u224B\u0338";
export const napos; = "\u0149";
export const napprox; = "\u2249";
export const natural; = "\u266E";
export const naturals; = "\u2115";
export const natur; = "\u266E";
export const nbsp; = "\u00A0";
export const nbsp = "\u00A0";
export const nbump; = "\u224E\u0338";
export const nbumpe; = "\u224F\u0338";
export const ncap; = "\u2A43";
export const Ncaron; = "\u0147";
export const ncaron; = "\u0148";
export const Ncedil; = "\u0145";
export const ncedil; = "\u0146";
export const ncong; = "\u2247";
export const ncongdot; = "\u2A6D\u0338";
export const ncup; = "\u2A42";
export const Ncy; = "\u041D";
export const ncy; = "\u043D";
export const ndash; = "\u2013";
export const nearhk; = "\u2924";
export const nearr; = "\u2197";
export const neArr; = "\u21D7";
export const nearrow; = "\u2197";
export const ne; = "\u2260";
export const nedot; = "\u2250\u0338";
export const NegativeMediumSpace; = "\u200B";
export const NegativeThickSpace; = "\u200B";
export const NegativeThinSpace; = "\u200B";
export const NegativeVeryThinSpace; = "\u200B";
export const nequiv; = "\u2262";
export const nesear; = "\u2928";
export const nesim; = "\u2242\u0338";
export const NestedGreaterGreater; = "\u226B";
export const NestedLessLess; = "\u226A";
export const NewLine; = "\u000A";
export const nexist; = "\u2204";
export const nexists; = "\u2204";
export const Nfr; = "\uD835\uDD11";
export const nfr; = "\uD835\uDD2B";
export const ngE; = "\u2267\u0338";
export const nge; = "\u2271";
export const ngeq; = "\u2271";
export const ngeqq; = "\u2267\u0338";
export const ngeqslant; = "\u2A7E\u0338";
export const nges; = "\u2A7E\u0338";
export const nGg; = "\u22D9\u0338";
export const ngsim; = "\u2275";
export const nGt; = "\u226B\u20D2";
export const ngt; = "\u226F";
export const ngtr; = "\u226F";
export const nGtv; = "\u226B\u0338";
export const nharr; = "\u21AE";
export const nhArr; = "\u21CE";
export const nhpar; = "\u2AF2";
export const ni; = "\u220B";
export const nis; = "\u22FC";
export const nisd; = "\u22FA";
export const niv; = "\u220B";
export const NJcy; = "\u040A";
export const njcy; = "\u045A";
export const nlarr; = "\u219A";
export const nlArr; = "\u21CD";
export const nldr; = "\u2025";
export const nlE; = "\u2266\u0338";
export const nle; = "\u2270";
export const nleftarrow; = "\u219A";
export const nLeftarrow; = "\u21CD";
export const nleftrightarrow; = "\u21AE";
export const nLeftrightarrow; = "\u21CE";
export const nleq; = "\u2270";
export const nleqq; = "\u2266\u0338";
export const nleqslant; = "\u2A7D\u0338";
export const nles; = "\u2A7D\u0338";
export const nless; = "\u226E";
export const nLl; = "\u22D8\u0338";
export const nlsim; = "\u2274";
export const nLt; = "\u226A\u20D2";
export const nlt; = "\u226E";
export const nltri; = "\u22EA";
export const nltrie; = "\u22EC";
export const nLtv; = "\u226A\u0338";
export const nmid; = "\u2224";
export const NoBreak; = "\u2060";
export const NonBreakingSpace; = "\u00A0";
export const nopf; = "\uD835\uDD5F";
export const Nopf; = "\u2115";
export const Not; = "\u2AEC";
export const not; = "\u00AC";
export const not = "\u00AC";
export const NotCongruent; = "\u2262";
export const NotCupCap; = "\u226D";
export const NotDoubleVerticalBar; = "\u2226";
export const NotElement; = "\u2209";
export const NotEqual; = "\u2260";
export const NotEqualTilde; = "\u2242\u0338";
export const NotExists; = "\u2204";
export const NotGreater; = "\u226F";
export const NotGreaterEqual; = "\u2271";
export const NotGreaterFullEqual; = "\u2267\u0338";
export const NotGreaterGreater; = "\u226B\u0338";
export const NotGreaterLess; = "\u2279";
export const NotGreaterSlantEqual; = "\u2A7E\u0338";
export const NotGreaterTilde; = "\u2275";
export const NotHumpDownHump; = "\u224E\u0338";
export const NotHumpEqual; = "\u224F\u0338";
export const notin; = "\u2209";
export const notindot; = "\u22F5\u0338";
export const notinE; = "\u22F9\u0338";
export const notinva; = "\u2209";
export const notinvb; = "\u22F7";
export const notinvc; = "\u22F6";
export const NotLeftTriangleBar; = "\u29CF\u0338";
export const NotLeftTriangle; = "\u22EA";
export const NotLeftTriangleEqual; = "\u22EC";
export const NotLess; = "\u226E";
export const NotLessEqual; = "\u2270";
export const NotLessGreater; = "\u2278";
export const NotLessLess; = "\u226A\u0338";
export const NotLessSlantEqual; = "\u2A7D\u0338";
export const NotLessTilde; = "\u2274";
export const NotNestedGreaterGreater; = "\u2AA2\u0338";
export const NotNestedLessLess; = "\u2AA1\u0338";
export const notni; = "\u220C";
export const notniva; = "\u220C";
export const notnivb; = "\u22FE";
export const notnivc; = "\u22FD";
export const NotPrecedes; = "\u2280";
export const NotPrecedesEqual; = "\u2AAF\u0338";
export const NotPrecedesSlantEqual; = "\u22E0";
export const NotReverseElement; = "\u220C";
export const NotRightTriangleBar; = "\u29D0\u0338";
export const NotRightTriangle; = "\u22EB";
export const NotRightTriangleEqual; = "\u22ED";
export const NotSquareSubset; = "\u228F\u0338";
export const NotSquareSubsetEqual; = "\u22E2";
export const NotSquareSuperset; = "\u2290\u0338";
export const NotSquareSupersetEqual; = "\u22E3";
export const NotSubset; = "\u2282\u20D2";
export const NotSubsetEqual; = "\u2288";
export const NotSucceeds; = "\u2281";
export const NotSucceedsEqual; = "\u2AB0\u0338";
export const NotSucceedsSlantEqual; = "\u22E1";
export const NotSucceedsTilde; = "\u227F\u0338";
export const NotSuperset; = "\u2283\u20D2";
export const NotSupersetEqual; = "\u2289";
export const NotTilde; = "\u2241";
export const NotTildeEqual; = "\u2244";
export const NotTildeFullEqual; = "\u2247";
export const NotTildeTilde; = "\u2249";
export const NotVerticalBar; = "\u2224";
export const nparallel; = "\u2226";
export const npar; = "\u2226";
export const nparsl; = "\u2AFD\u20E5";
export const npart; = "\u2202\u0338";
export const npolint; = "\u2A14";
export const npr; = "\u2280";
export const nprcue; = "\u22E0";
export const nprec; = "\u2280";
export const npreceq; = "\u2AAF\u0338";
export const npre; = "\u2AAF\u0338";
export const nrarrc; = "\u2933\u0338";
export const nrarr; = "\u219B";
export const nrArr; = "\u21CF";
export const nrarrw; = "\u219D\u0338";
export const nrightarrow; = "\u219B";
export const nRightarrow; = "\u21CF";
export const nrtri; = "\u22EB";
export const nrtrie; = "\u22ED";
export const nsc; = "\u2281";
export const nsccue; = "\u22E1";
export const nsce; = "\u2AB0\u0338";
export const Nscr; = "\uD835\uDCA9";
export const nscr; = "\uD835\uDCC3";
export const nshortmid; = "\u2224";
export const nshortparallel; = "\u2226";
export const nsim; = "\u2241";
export const nsime; = "\u2244";
export const nsimeq; = "\u2244";
export const nsmid; = "\u2224";
export const nspar; = "\u2226";
export const nsqsube; = "\u22E2";
export const nsqsupe; = "\u22E3";
export const nsub; = "\u2284";
export const nsubE; = "\u2AC5\u0338";
export const nsube; = "\u2288";
export const nsubset; = "\u2282\u20D2";
export const nsubseteq; = "\u2288";
export const nsubseteqq; = "\u2AC5\u0338";
export const nsucc; = "\u2281";
export const nsucceq; = "\u2AB0\u0338";
export const nsup; = "\u2285";
export const nsupE; = "\u2AC6\u0338";
export const nsupe; = "\u2289";
export const nsupset; = "\u2283\u20D2";
export const nsupseteq; = "\u2289";
export const nsupseteqq; = "\u2AC6\u0338";
export const ntgl; = "\u2279";
export const Ntilde; = "\u00D1";
export const Ntilde = "\u00D1";
export const ntilde; = "\u00F1";
export const ntilde = "\u00F1";
export const ntlg; = "\u2278";
export const ntriangleleft; = "\u22EA";
export const ntrianglelefteq; = "\u22EC";
export const ntriangleright; = "\u22EB";
export const ntrianglerighteq; = "\u22ED";
export const Nu; = "\u039D";
export const nu; = "\u03BD";
export const num; = "\u0023";
export const numero; = "\u2116";
export const numsp; = "\u2007";
export const nvap; = "\u224D\u20D2";
export const nvdash; = "\u22AC";
export const nvDash; = "\u22AD";
export const nVdash; = "\u22AE";
export const nVDash; = "\u22AF";
export const nvge; = "\u2265\u20D2";
export const nvgt; = "\u003E\u20D2";
export const nvHarr; = "\u2904";
export const nvinfin; = "\u29DE";
export const nvlArr; = "\u2902";
export const nvle; = "\u2264\u20D2";
export const nvlt; = "\u003C\u20D2";
export const nvltrie; = "\u22B4\u20D2";
export const nvrArr; = "\u2903";
export const nvrtrie; = "\u22B5\u20D2";
export const nvsim; = "\u223C\u20D2";
export const nwarhk; = "\u2923";
export const nwarr; = "\u2196";
export const nwArr; = "\u21D6";
export const nwarrow; = "\u2196";
export const nwnear; = "\u2927";
export const Oacute; = "\u00D3";
export const Oacute = "\u00D3";
export const oacute; = "\u00F3";
export const oacute = "\u00F3";
export const oast; = "\u229B";
export const Ocirc; = "\u00D4";
export const Ocirc = "\u00D4";
export const ocirc; = "\u00F4";
export const ocirc = "\u00F4";
export const ocir; = "\u229A";
export const Ocy; = "\u041E";
export const ocy; = "\u043E";
export const odash; = "\u229D";
export const Odblac; = "\u0150";
export const odblac; = "\u0151";
export const odiv; = "\u2A38";
export const odot; = "\u2299";
export const odsold; = "\u29BC";
export const OElig; = "\u0152";
export const oelig; = "\u0153";
export const ofcir; = "\u29BF";
export const Ofr; = "\uD835\uDD12";
export const ofr; = "\uD835\uDD2C";
export const ogon; = "\u02DB";
export const Ograve; = "\u00D2";
export const Ograve = "\u00D2";
export const ograve; = "\u00F2";
export const ograve = "\u00F2";
export const ogt; = "\u29C1";
export const ohbar; = "\u29B5";
export const ohm; = "\u03A9";
export const oint; = "\u222E";
export const olarr; = "\u21BA";
export const olcir; = "\u29BE";
export const olcross; = "\u29BB";
export const oline; = "\u203E";
export const olt; = "\u29C0";
export const Omacr; = "\u014C";
export const omacr; = "\u014D";
export const Omega; = "\u03A9";
export const omega; = "\u03C9";
export const Omicron; = "\u039F";
export const omicron; = "\u03BF";
export const omid; = "\u29B6";
export const ominus; = "\u2296";
export const Oopf; = "\uD835\uDD46";
export const oopf; = "\uD835\uDD60";
export const opar; = "\u29B7";
export const OpenCurlyDoubleQuote; = "\u201C";
export const OpenCurlyQuote; = "\u2018";
export const operp; = "\u29B9";
export const oplus; = "\u2295";
export const orarr; = "\u21BB";
export const Or; = "\u2A54";
export const or; = "\u2228";
export const ord; = "\u2A5D";
export const order; = "\u2134";
export const orderof; = "\u2134";
export const ordf; = "\u00AA";
export const ordf = "\u00AA";
export const ordm; = "\u00BA";
export const ordm = "\u00BA";
export const origof; = "\u22B6";
export const oror; = "\u2A56";
export const orslope; = "\u2A57";
export const orv; = "\u2A5B";
export const oS; = "\u24C8";
export const Oscr; = "\uD835\uDCAA";
export const oscr; = "\u2134";
export const Oslash; = "\u00D8";
export const Oslash = "\u00D8";
export const oslash; = "\u00F8";
export const oslash = "\u00F8";
export const osol; = "\u2298";
export const Otilde; = "\u00D5";
export const Otilde = "\u00D5";
export const otilde; = "\u00F5";
export const otilde = "\u00F5";
export const otimesas; = "\u2A36";
export const Otimes; = "\u2A37";
export const otimes; = "\u2297";
export const Ouml; = "\u00D6";
export const Ouml = "\u00D6";
export const ouml; = "\u00F6";
export const ouml = "\u00F6";
export const ovbar; = "\u233D";
export const OverBar; = "\u203E";
export const OverBrace; = "\u23DE";
export const OverBracket; = "\u23B4";
export const OverParenthesis; = "\u23DC";
export const para; = "\u00B6";
export const para = "\u00B6";
export const parallel; = "\u2225";
export const par; = "\u2225";
export const parsim; = "\u2AF3";
export const parsl; = "\u2AFD";
export const part; = "\u2202";
export const PartialD; = "\u2202";
export const Pcy; = "\u041F";
export const pcy; = "\u043F";
export const percnt; = "\u0025";
export const period; = "\u002E";
export const permil; = "\u2030";
export const perp; = "\u22A5";
export const pertenk; = "\u2031";
export const Pfr; = "\uD835\uDD13";
export const pfr; = "\uD835\uDD2D";
export const Phi; = "\u03A6";
export const phi; = "\u03C6";
export const phiv; = "\u03D5";
export const phmmat; = "\u2133";
export const phone; = "\u260E";
export const Pi; = "\u03A0";
export const pi; = "\u03C0";
export const pitchfork; = "\u22D4";
export const piv; = "\u03D6";
export const planck; = "\u210F";
export const planckh; = "\u210E";
export const plankv; = "\u210F";
export const plusacir; = "\u2A23";
export const plusb; = "\u229E";
export const pluscir; = "\u2A22";
export const plus; = "\u002B";
export const plusdo; = "\u2214";
export const plusdu; = "\u2A25";
export const pluse; = "\u2A72";
export const PlusMinus; = "\u00B1";
export const plusmn; = "\u00B1";
export const plusmn = "\u00B1";
export const plussim; = "\u2A26";
export const plustwo; = "\u2A27";
export const pm; = "\u00B1";
export const Poincareplane; = "\u210C";
export const pointint; = "\u2A15";
export const popf; = "\uD835\uDD61";
export const Popf; = "\u2119";
export const pound; = "\u00A3";
export const pound = "\u00A3";
export const prap; = "\u2AB7";
export const Pr; = "\u2ABB";
export const pr; = "\u227A";
export const prcue; = "\u227C";
export const precapprox; = "\u2AB7";
export const prec; = "\u227A";
export const preccurlyeq; = "\u227C";
export const Precedes; = "\u227A";
export const PrecedesEqual; = "\u2AAF";
export const PrecedesSlantEqual; = "\u227C";
export const PrecedesTilde; = "\u227E";
export const preceq; = "\u2AAF";
export const precnapprox; = "\u2AB9";
export const precneqq; = "\u2AB5";
export const precnsim; = "\u22E8";
export const pre; = "\u2AAF";
export const prE; = "\u2AB3";
export const precsim; = "\u227E";
export const prime; = "\u2032";
export const Prime; = "\u2033";
export const primes; = "\u2119";
export const prnap; = "\u2AB9";
export const prnE; = "\u2AB5";
export const prnsim; = "\u22E8";
export const prod; = "\u220F";
export const Product; = "\u220F";
export const profalar; = "\u232E";
export const profline; = "\u2312";
export const profsurf; = "\u2313";
export const prop; = "\u221D";
export const Proportional; = "\u221D";
export const Proportion; = "\u2237";
export const propto; = "\u221D";
export const prsim; = "\u227E";
export const prurel; = "\u22B0";
export const Pscr; = "\uD835\uDCAB";
export const pscr; = "\uD835\uDCC5";
export const Psi; = "\u03A8";
export const psi; = "\u03C8";
export const puncsp; = "\u2008";
export const Qfr; = "\uD835\uDD14";
export const qfr; = "\uD835\uDD2E";
export const qint; = "\u2A0C";
export const qopf; = "\uD835\uDD62";
export const Qopf; = "\u211A";
export const qprime; = "\u2057";
export const Qscr; = "\uD835\uDCAC";
export const qscr; = "\uD835\uDCC6";
export const quaternions; = "\u210D";
export const quatint; = "\u2A16";
export const quest; = "\u003F";
export const questeq; = "\u225F";
export const quot; = "\u0022";
export const quot = "\u0022";
export const QUOT; = "\u0022";
export const QUOT = "\u0022";
export const rAarr; = "\u21DB";
export const race; = "\u223D\u0331";
export const Racute; = "\u0154";
export const racute; = "\u0155";
export const radic; = "\u221A";
export const raemptyv; = "\u29B3";
export const rang; = "\u27E9";
export const Rang; = "\u27EB";
export const rangd; = "\u2992";
export const range; = "\u29A5";
export const rangle; = "\u27E9";
export const raquo; = "\u00BB";
export const raquo = "\u00BB";
export const rarrap; = "\u2975";
export const rarrb; = "\u21E5";
export const rarrbfs; = "\u2920";
export const rarrc; = "\u2933";
export const rarr; = "\u2192";
export const Rarr; = "\u21A0";
export const rArr; = "\u21D2";
export const rarrfs; = "\u291E";
export const rarrhk; = "\u21AA";
export const rarrlp; = "\u21AC";
export const rarrpl; = "\u2945";
export const rarrsim; = "\u2974";
export const Rarrtl; = "\u2916";
export const rarrtl; = "\u21A3";
export const rarrw; = "\u219D";
export const ratail; = "\u291A";
export const rAtail; = "\u291C";
export const ratio; = "\u2236";
export const rationals; = "\u211A";
export const rbarr; = "\u290D";
export const rBarr; = "\u290F";
export const RBarr; = "\u2910";
export const rbbrk; = "\u2773";
export const rbrace; = "\u007D";
export const rbrack; = "\u005D";
export const rbrke; = "\u298C";
export const rbrksld; = "\u298E";
export const rbrkslu; = "\u2990";
export const Rcaron; = "\u0158";
export const rcaron; = "\u0159";
export const Rcedil; = "\u0156";
export const rcedil; = "\u0157";
export const rceil; = "\u2309";
export const rcub; = "\u007D";
export const Rcy; = "\u0420";
export const rcy; = "\u0440";
export const rdca; = "\u2937";
export const rdldhar; = "\u2969";
export const rdquo; = "\u201D";
export const rdquor; = "\u201D";
export const rdsh; = "\u21B3";
export const real; = "\u211C";
export const realine; = "\u211B";
export const realpart; = "\u211C";
export const reals; = "\u211D";
export const Re; = "\u211C";
export const rect; = "\u25AD";
export const reg; = "\u00AE";
export const reg = "\u00AE";
export const REG; = "\u00AE";
export const REG = "\u00AE";
export const ReverseElement; = "\u220B";
export const ReverseEquilibrium; = "\u21CB";
export const ReverseUpEquilibrium; = "\u296F";
export const rfisht; = "\u297D";
export const rfloor; = "\u230B";
export const rfr; = "\uD835\uDD2F";
export const Rfr; = "\u211C";
export const rHar; = "\u2964";
export const rhard; = "\u21C1";
export const rharu; = "\u21C0";
export const rharul; = "\u296C";
export const Rho; = "\u03A1";
export const rho; = "\u03C1";
export const rhov; = "\u03F1";
export const RightAngleBracket; = "\u27E9";
export const RightArrowBar; = "\u21E5";
export const rightarrow; = "\u2192";
export const RightArrow; = "\u2192";
export const Rightarrow; = "\u21D2";
export const RightArrowLeftArrow; = "\u21C4";
export const rightarrowtail; = "\u21A3";
export const RightCeiling; = "\u2309";
export const RightDoubleBracket; = "\u27E7";
export const RightDownTeeVector; = "\u295D";
export const RightDownVectorBar; = "\u2955";
export const RightDownVector; = "\u21C2";
export const RightFloor; = "\u230B";
export const rightharpoondown; = "\u21C1";
export const rightharpoonup; = "\u21C0";
export const rightleftarrows; = "\u21C4";
export const rightleftharpoons; = "\u21CC";
export const rightrightarrows; = "\u21C9";
export const rightsquigarrow; = "\u219D";
export const RightTeeArrow; = "\u21A6";
export const RightTee; = "\u22A2";
export const RightTeeVector; = "\u295B";
export const rightthreetimes; = "\u22CC";
export const RightTriangleBar; = "\u29D0";
export const RightTriangle; = "\u22B3";
export const RightTriangleEqual; = "\u22B5";
export const RightUpDownVector; = "\u294F";
export const RightUpTeeVector; = "\u295C";
export const RightUpVectorBar; = "\u2954";
export const RightUpVector; = "\u21BE";
export const RightVectorBar; = "\u2953";
export const RightVector; = "\u21C0";
export const ring; = "\u02DA";
export const risingdotseq; = "\u2253";
export const rlarr; = "\u21C4";
export const rlhar; = "\u21CC";
export const rlm; = "\u200F";
export const rmoustache; = "\u23B1";
export const rmoust; = "\u23B1";
export const rnmid; = "\u2AEE";
export const roang; = "\u27ED";
export const roarr; = "\u21FE";
export const robrk; = "\u27E7";
export const ropar; = "\u2986";
export const ropf; = "\uD835\uDD63";
export const Ropf; = "\u211D";
export const roplus; = "\u2A2E";
export const rotimes; = "\u2A35";
export const RoundImplies; = "\u2970";
export const rpar; = "\u0029";
export const rpargt; = "\u2994";
export const rppolint; = "\u2A12";
export const rrarr; = "\u21C9";
export const Rrightarrow; = "\u21DB";
export const rsaquo; = "\u203A";
export const rscr; = "\uD835\uDCC7";
export const Rscr; = "\u211B";
export const rsh; = "\u21B1";
export const Rsh; = "\u21B1";
export const rsqb; = "\u005D";
export const rsquo; = "\u2019";
export const rsquor; = "\u2019";
export const rthree; = "\u22CC";
export const rtimes; = "\u22CA";
export const rtri; = "\u25B9";
export const rtrie; = "\u22B5";
export const rtrif; = "\u25B8";
export const rtriltri; = "\u29CE";
export const RuleDelayed; = "\u29F4";
export const ruluhar; = "\u2968";
export const rx; = "\u211E";
export const Sacute; = "\u015A";
export const sacute; = "\u015B";
export const sbquo; = "\u201A";
export const scap; = "\u2AB8";
export const Scaron; = "\u0160";
export const scaron; = "\u0161";
export const Sc; = "\u2ABC";
export const sc; = "\u227B";
export const sccue; = "\u227D";
export const sce; = "\u2AB0";
export const scE; = "\u2AB4";
export const Scedil; = "\u015E";
export const scedil; = "\u015F";
export const Scirc; = "\u015C";
export const scirc; = "\u015D";
export const scnap; = "\u2ABA";
export const scnE; = "\u2AB6";
export const scnsim; = "\u22E9";
export const scpolint; = "\u2A13";
export const scsim; = "\u227F";
export const Scy; = "\u0421";
export const scy; = "\u0441";
export const sdotb; = "\u22A1";
export const sdot; = "\u22C5";
export const sdote; = "\u2A66";
export const searhk; = "\u2925";
export const searr; = "\u2198";
export const seArr; = "\u21D8";
export const searrow; = "\u2198";
export const sect; = "\u00A7";
export const sect = "\u00A7";
export const semi; = "\u003B";
export const seswar; = "\u2929";
export const setminus; = "\u2216";
export const setmn; = "\u2216";
export const sext; = "\u2736";
export const Sfr; = "\uD835\uDD16";
export const sfr; = "\uD835\uDD30";
export const sfrown; = "\u2322";
export const sharp; = "\u266F";
export const SHCHcy; = "\u0429";
export const shchcy; = "\u0449";
export const SHcy; = "\u0428";
export const shcy; = "\u0448";
export const ShortDownArrow; = "\u2193";
export const ShortLeftArrow; = "\u2190";
export const shortmid; = "\u2223";
export const shortparallel; = "\u2225";
export const ShortRightArrow; = "\u2192";
export const ShortUpArrow; = "\u2191";
export const shy; = "\u00AD";
export const shy = "\u00AD";
export const Sigma; = "\u03A3";
export const sigma; = "\u03C3";
export const sigmaf; = "\u03C2";
export const sigmav; = "\u03C2";
export const sim; = "\u223C";
export const simdot; = "\u2A6A";
export const sime; = "\u2243";
export const simeq; = "\u2243";
export const simg; = "\u2A9E";
export const simgE; = "\u2AA0";
export const siml; = "\u2A9D";
export const simlE; = "\u2A9F";
export const simne; = "\u2246";
export const simplus; = "\u2A24";
export const simrarr; = "\u2972";
export const slarr; = "\u2190";
export const SmallCircle; = "\u2218";
export const smallsetminus; = "\u2216";
export const smashp; = "\u2A33";
export const smeparsl; = "\u29E4";
export const smid; = "\u2223";
export const smile; = "\u2323";
export const smt; = "\u2AAA";
export const smte; = "\u2AAC";
export const smtes; = "\u2AAC\uFE00";
export const SOFTcy; = "\u042C";
export const softcy; = "\u044C";
export const solbar; = "\u233F";
export const solb; = "\u29C4";
export const sol; = "\u002F";
export const Sopf; = "\uD835\uDD4A";
export const sopf; = "\uD835\uDD64";
export const spades; = "\u2660";
export const spadesuit; = "\u2660";
export const spar; = "\u2225";
export const sqcap; = "\u2293";
export const sqcaps; = "\u2293\uFE00";
export const sqcup; = "\u2294";
export const sqcups; = "\u2294\uFE00";
export const Sqrt; = "\u221A";
export const sqsub; = "\u228F";
export const sqsube; = "\u2291";
export const sqsubset; = "\u228F";
export const sqsubseteq; = "\u2291";
export const sqsup; = "\u2290";
export const sqsupe; = "\u2292";
export const sqsupset; = "\u2290";
export const sqsupseteq; = "\u2292";
export const square; = "\u25A1";
export const Square; = "\u25A1";
export const SquareIntersection; = "\u2293";
export const SquareSubset; = "\u228F";
export const SquareSubsetEqual; = "\u2291";
export const SquareSuperset; = "\u2290";
export const SquareSupersetEqual; = "\u2292";
export const SquareUnion; = "\u2294";
export const squarf; = "\u25AA";
export const squ; = "\u25A1";
export const squf; = "\u25AA";
export const srarr; = "\u2192";
export const Sscr; = "\uD835\uDCAE";
export const sscr; = "\uD835\uDCC8";
export const ssetmn; = "\u2216";
export const ssmile; = "\u2323";
export const sstarf; = "\u22C6";
export const Star; = "\u22C6";
export const star; = "\u2606";
export const starf; = "\u2605";
export const straightepsilon; = "\u03F5";
export const straightphi; = "\u03D5";
export const strns; = "\u00AF";
export const sub; = "\u2282";
export const Sub; = "\u22D0";
export const subdot; = "\u2ABD";
export const subE; = "\u2AC5";
export const sube; = "\u2286";
export const subedot; = "\u2AC3";
export const submult; = "\u2AC1";
export const subnE; = "\u2ACB";
export const subne; = "\u228A";
export const subplus; = "\u2ABF";
export const subrarr; = "\u2979";
export const subset; = "\u2282";
export const Subset; = "\u22D0";
export const subseteq; = "\u2286";
export const subseteqq; = "\u2AC5";
export const SubsetEqual; = "\u2286";
export const subsetneq; = "\u228A";
export const subsetneqq; = "\u2ACB";
export const subsim; = "\u2AC7";
export const subsub; = "\u2AD5";
export const subsup; = "\u2AD3";
export const succapprox; = "\u2AB8";
export const succ; = "\u227B";
export const succcurlyeq; = "\u227D";
export const Succeeds; = "\u227B";
export const SucceedsEqual; = "\u2AB0";
export const SucceedsSlantEqual; = "\u227D";
export const SucceedsTilde; = "\u227F";
export const succeq; = "\u2AB0";
export const succnapprox; = "\u2ABA";
export const succneqq; = "\u2AB6";
export const succnsim; = "\u22E9";
export const succsim; = "\u227F";
export const SuchThat; = "\u220B";
export const sum; = "\u2211";
export const Sum; = "\u2211";
export const sung; = "\u266A";
export const sup1; = "\u00B9";
export const sup1 = "\u00B9";
export const sup2; = "\u00B2";
export const sup2 = "\u00B2";
export const sup3; = "\u00B3";
export const sup3 = "\u00B3";
export const sup; = "\u2283";
export const Sup; = "\u22D1";
export const supdot; = "\u2ABE";
export const supdsub; = "\u2AD8";
export const supE; = "\u2AC6";
export const supe; = "\u2287";
export const supedot; = "\u2AC4";
export const Superset; = "\u2283";
export const SupersetEqual; = "\u2287";
export const suphsol; = "\u27C9";
export const suphsub; = "\u2AD7";
export const suplarr; = "\u297B";
export const supmult; = "\u2AC2";
export const supnE; = "\u2ACC";
export const supne; = "\u228B";
export const supplus; = "\u2AC0";
export const supset; = "\u2283";
export const Supset; = "\u22D1";
export const supseteq; = "\u2287";
export const supseteqq; = "\u2AC6";
export const supsetneq; = "\u228B";
export const supsetneqq; = "\u2ACC";
export const supsim; = "\u2AC8";
export const supsub; = "\u2AD4";
export const supsup; = "\u2AD6";
export const swarhk; = "\u2926";
export const swarr; = "\u2199";
export const swArr; = "\u21D9";
export const swarrow; = "\u2199";
export const swnwar; = "\u292A";
export const szlig; = "\u00DF";
export const szlig = "\u00DF";
export const Tab; = "\u0009";
export const target; = "\u2316";
export const Tau; = "\u03A4";
export const tau; = "\u03C4";
export const tbrk; = "\u23B4";
export const Tcaron; = "\u0164";
export const tcaron; = "\u0165";
export const Tcedil; = "\u0162";
export const tcedil; = "\u0163";
export const Tcy; = "\u0422";
export const tcy; = "\u0442";
export const tdot; = "\u20DB";
export const telrec; = "\u2315";
export const Tfr; = "\uD835\uDD17";
export const tfr; = "\uD835\uDD31";
export const there4; = "\u2234";
export const therefore; = "\u2234";
export const Therefore; = "\u2234";
export const Theta; = "\u0398";
export const theta; = "\u03B8";
export const thetasym; = "\u03D1";
export const thetav; = "\u03D1";
export const thickapprox; = "\u2248";
export const thicksim; = "\u223C";
export const ThickSpace; = "\u205F\u200A";
export const ThinSpace; = "\u2009";
export const thinsp; = "\u2009";
export const thkap; = "\u2248";
export const thksim; = "\u223C";
export const THORN; = "\u00DE";
export const THORN = "\u00DE";
export const thorn; = "\u00FE";
export const thorn = "\u00FE";
export const tilde; = "\u02DC";
export const Tilde; = "\u223C";
export const TildeEqual; = "\u2243";
export const TildeFullEqual; = "\u2245";
export const TildeTilde; = "\u2248";
export const timesbar; = "\u2A31";
export const timesb; = "\u22A0";
export const times; = "\u00D7";
export const times = "\u00D7";
export const timesd; = "\u2A30";
export const tint; = "\u222D";
export const toea; = "\u2928";
export const topbot; = "\u2336";
export const topcir; = "\u2AF1";
export const top; = "\u22A4";
export const Topf; = "\uD835\uDD4B";
export const topf; = "\uD835\uDD65";
export const topfork; = "\u2ADA";
export const tosa; = "\u2929";
export const tprime; = "\u2034";
export const trade; = "\u2122";
export const TRADE; = "\u2122";
export const triangle; = "\u25B5";
export const triangledown; = "\u25BF";
export const triangleleft; = "\u25C3";
export const trianglelefteq; = "\u22B4";
export const triangleq; = "\u225C";
export const triangleright; = "\u25B9";
export const trianglerighteq; = "\u22B5";
export const tridot; = "\u25EC";
export const trie; = "\u225C";
export const triminus; = "\u2A3A";
export const TripleDot; = "\u20DB";
export const triplus; = "\u2A39";
export const trisb; = "\u29CD";
export const tritime; = "\u2A3B";
export const trpezium; = "\u23E2";
export const Tscr; = "\uD835\uDCAF";
export const tscr; = "\uD835\uDCC9";
export const TScy; = "\u0426";
export const tscy; = "\u0446";
export const TSHcy; = "\u040B";
export const tshcy; = "\u045B";
export const Tstrok; = "\u0166";
export const tstrok; = "\u0167";
export const twixt; = "\u226C";
export const twoheadleftarrow; = "\u219E";
export const twoheadrightarrow; = "\u21A0";
export const Uacute; = "\u00DA";
export const Uacute = "\u00DA";
export const uacute; = "\u00FA";
export const uacute = "\u00FA";
export const uarr; = "\u2191";
export const Uarr; = "\u219F";
export const uArr; = "\u21D1";
export const Uarrocir; = "\u2949";
export const Ubrcy; = "\u040E";
export const ubrcy; = "\u045E";
export const Ubreve; = "\u016C";
export const ubreve; = "\u016D";
export const Ucirc; = "\u00DB";
export const Ucirc = "\u00DB";
export const ucirc; = "\u00FB";
export const ucirc = "\u00FB";
export const Ucy; = "\u0423";
export const ucy; = "\u0443";
export const udarr; = "\u21C5";
export const Udblac; = "\u0170";
export const udblac; = "\u0171";
export const udhar; = "\u296E";
export const ufisht; = "\u297E";
export const Ufr; = "\uD835\uDD18";
export const ufr; = "\uD835\uDD32";
export const Ugrave; = "\u00D9";
export const Ugrave = "\u00D9";
export const ugrave; = "\u00F9";
export const ugrave = "\u00F9";
export const uHar; = "\u2963";
export const uharl; = "\u21BF";
export const uharr; = "\u21BE";
export const uhblk; = "\u2580";
export const ulcorn; = "\u231C";
export const ulcorner; = "\u231C";
export const ulcrop; = "\u230F";
export const ultri; = "\u25F8";
export const Umacr; = "\u016A";
export const umacr; = "\u016B";
export const uml; = "\u00A8";
export const uml = "\u00A8";
export const UnderBar; = "\u005F";
export const UnderBrace; = "\u23DF";
export const UnderBracket; = "\u23B5";
export const UnderParenthesis; = "\u23DD";
export const Union; = "\u22C3";
export const UnionPlus; = "\u228E";
export const Uogon; = "\u0172";
export const uogon; = "\u0173";
export const Uopf; = "\uD835\uDD4C";
export const uopf; = "\uD835\uDD66";
export const UpArrowBar; = "\u2912";
export const uparrow; = "\u2191";
export const UpArrow; = "\u2191";
export const Uparrow; = "\u21D1";
export const UpArrowDownArrow; = "\u21C5";
export const updownarrow; = "\u2195";
export const UpDownArrow; = "\u2195";
export const Updownarrow; = "\u21D5";
export const UpEquilibrium; = "\u296E";
export const upharpoonleft; = "\u21BF";
export const upharpoonright; = "\u21BE";
export const uplus; = "\u228E";
export const UpperLeftArrow; = "\u2196";
export const UpperRightArrow; = "\u2197";
export const upsi; = "\u03C5";
export const Upsi; = "\u03D2";
export const upsih; = "\u03D2";
export const Upsilon; = "\u03A5";
export const upsilon; = "\u03C5";
export const UpTeeArrow; = "\u21A5";
export const UpTee; = "\u22A5";
export const upuparrows; = "\u21C8";
export const urcorn; = "\u231D";
export const urcorner; = "\u231D";
export const urcrop; = "\u230E";
export const Uring; = "\u016E";
export const uring; = "\u016F";
export const urtri; = "\u25F9";
export const Uscr; = "\uD835\uDCB0";
export const uscr; = "\uD835\uDCCA";
export const utdot; = "\u22F0";
export const Utilde; = "\u0168";
export const utilde; = "\u0169";
export const utri; = "\u25B5";
export const utrif; = "\u25B4";
export const uuarr; = "\u21C8";
export const Uuml; = "\u00DC";
export const Uuml = "\u00DC";
export const uuml; = "\u00FC";
export const uuml = "\u00FC";
export const uwangle; = "\u29A7";
export const vangrt; = "\u299C";
export const varepsilon; = "\u03F5";
export const varkappa; = "\u03F0";
export const varnothing; = "\u2205";
export const varphi; = "\u03D5";
export const varpi; = "\u03D6";
export const varpropto; = "\u221D";
export const varr; = "\u2195";
export const vArr; = "\u21D5";
export const varrho; = "\u03F1";
export const varsigma; = "\u03C2";
export const varsubsetneq; = "\u228A\uFE00";
export const varsubsetneqq; = "\u2ACB\uFE00";
export const varsupsetneq; = "\u228B\uFE00";
export const varsupsetneqq; = "\u2ACC\uFE00";
export const vartheta; = "\u03D1";
export const vartriangleleft; = "\u22B2";
export const vartriangleright; = "\u22B3";
export const vBar; = "\u2AE8";
export const Vbar; = "\u2AEB";
export const vBarv; = "\u2AE9";
export const Vcy; = "\u0412";
export const vcy; = "\u0432";
export const vdash; = "\u22A2";
export const vDash; = "\u22A8";
export const Vdash; = "\u22A9";
export const VDash; = "\u22AB";
export const Vdashl; = "\u2AE6";
export const veebar; = "\u22BB";
export const vee; = "\u2228";
export const Vee; = "\u22C1";
export const veeeq; = "\u225A";
export const vellip; = "\u22EE";
export const verbar; = "\u007C";
export const Verbar; = "\u2016";
export const vert; = "\u007C";
export const Vert; = "\u2016";
export const VerticalBar; = "\u2223";
export const VerticalLine; = "\u007C";
export const VerticalSeparator; = "\u2758";
export const VerticalTilde; = "\u2240";
export const VeryThinSpace; = "\u200A";
export const Vfr; = "\uD835\uDD19";
export const vfr; = "\uD835\uDD33";
export const vltri; = "\u22B2";
export const vnsub; = "\u2282\u20D2";
export const vnsup; = "\u2283\u20D2";
export const Vopf; = "\uD835\uDD4D";
export const vopf; = "\uD835\uDD67";
export const vprop; = "\u221D";
export const vrtri; = "\u22B3";
export const Vscr; = "\uD835\uDCB1";
export const vscr; = "\uD835\uDCCB";
export const vsubnE; = "\u2ACB\uFE00";
export const vsubne; = "\u228A\uFE00";
export const vsupnE; = "\u2ACC\uFE00";
export const vsupne; = "\u228B\uFE00";
export const Vvdash; = "\u22AA";
export const vzigzag; = "\u299A";
export const Wcirc; = "\u0174";
export const wcirc; = "\u0175";
export const wedbar; = "\u2A5F";
export const wedge; = "\u2227";
export const Wedge; = "\u22C0";
export const wedgeq; = "\u2259";
export const weierp; = "\u2118";
export const Wfr; = "\uD835\uDD1A";
export const wfr; = "\uD835\uDD34";
export const Wopf; = "\uD835\uDD4E";
export const wopf; = "\uD835\uDD68";
export const wp; = "\u2118";
export const wr; = "\u2240";
export const wreath; = "\u2240";
export const Wscr; = "\uD835\uDCB2";
export const wscr; = "\uD835\uDCCC";
export const xcap; = "\u22C2";
export const xcirc; = "\u25EF";
export const xcup; = "\u22C3";
export const xdtri; = "\u25BD";
export const Xfr; = "\uD835\uDD1B";
export const xfr; = "\uD835\uDD35";
export const xharr; = "\u27F7";
export const xhArr; = "\u27FA";
export const Xi; = "\u039E";
export const xi; = "\u03BE";
export const xlarr; = "\u27F5";
export const xlArr; = "\u27F8";
export const xmap; = "\u27FC";
export const xnis; = "\u22FB";
export const xodot; = "\u2A00";
export const Xopf; = "\uD835\uDD4F";
export const xopf; = "\uD835\uDD69";
export const xoplus; = "\u2A01";
export const xotime; = "\u2A02";
export const xrarr; = "\u27F6";
export const xrArr; = "\u27F9";
export const Xscr; = "\uD835\uDCB3";
export const xscr; = "\uD835\uDCCD";
export const xsqcup; = "\u2A06";
export const xuplus; = "\u2A04";
export const xutri; = "\u25B3";
export const xvee; = "\u22C1";
export const xwedge; = "\u22C0";
export const Yacute; = "\u00DD";
export const Yacute = "\u00DD";
export const yacute; = "\u00FD";
export const yacute = "\u00FD";
export const YAcy; = "\u042F";
export const yacy; = "\u044F";
export const Ycirc; = "\u0176";
export const ycirc; = "\u0177";
export const Ycy; = "\u042B";
export const ycy; = "\u044B";
export const yen; = "\u00A5";
export const yen = "\u00A5";
export const Yfr; = "\uD835\uDD1C";
export const yfr; = "\uD835\uDD36";
export const YIcy; = "\u0407";
export const yicy; = "\u0457";
export const Yopf; = "\uD835\uDD50";
export const yopf; = "\uD835\uDD6A";
export const Yscr; = "\uD835\uDCB4";
export const yscr; = "\uD835\uDCCE";
export const YUcy; = "\u042E";
export const yucy; = "\u044E";
export const yuml; = "\u00FF";
export const yuml = "\u00FF";
export const Yuml; = "\u0178";
export const Zacute; = "\u0179";
export const zacute; = "\u017A";
export const Zcaron; = "\u017D";
export const zcaron; = "\u017E";
export const Zcy; = "\u0417";
export const zcy; = "\u0437";
export const Zdot; = "\u017B";
export const zdot; = "\u017C";
export const zeetrf; = "\u2128";
export const ZeroWidthSpace; = "\u200B";
export const Zeta; = "\u0396";
export const zeta; = "\u03B6";
export const zfr; = "\uD835\uDD37";
export const Zfr; = "\u2128";
export const ZHcy; = "\u0416";
export const zhcy; = "\u0436";
export const zigrarr; = "\u21DD";
export const zopf; = "\uD835\uDD6B";
export const Zopf; = "\u2124";
export const Zscr; = "\uD835\uDCB5";
export const zscr; = "\uD835\uDCCF";
export const zwj; = "\u200D";
export const zwnj; = "\u200C";
export const format = function (f) {
    if (!isString(f)) {
        var objects = [];
        for (var i = 0; i < arguments.length; i++) {
            objects.push(inspect(arguments[i]));
        }
        return objects.join(' ');
    }
    var i = 1;
    var args = arguments;
    var len = args.length;
    var str = String(f).replace(formatRegExp, function (x) {
        if (x === '%%')
            return '%';
        if (i >= len)
            return x;
        switch (x) {
            case '%s': return String(args[i++]);
            case '%d': return Number(args[i++]);
            case '%j':
                try {
                    return JSON.stringify(args[i++]);
                }
                catch (_) {
                    return '[Circular]';
                }
            default:
                return x;
        }
    });
    for (var x = args[i]; i < len; x = args[++i]) {
        if (isNull(x) || !isObject(x)) {
            str += ' ' + x;
        }
        else {
            str += ' ' + inspect(x);
        }
    }
    return str;
};
export const deprecate = function (fn, msg) {
    if (isUndefined(global.process)) {
        return function () {
            return exports.deprecate(fn, msg).apply(this, arguments);
        };
    }
    if (process.noDeprecation === true) {
        return fn;
    }
    var warned = false;
    function deprecated() {
        if (!warned) {
            if (process.throwDeprecation) {
                throw new Error(msg);
            }
            else if (process.traceDeprecation) {
                console.trace(msg);
            }
            else {
                console.error(msg);
            }
            warned = true;
        }
        return fn.apply(this, arguments);
    }
    return deprecated;
};
export const debuglog = function (set) {
    if (isUndefined(debugEnviron))
        debugEnviron = process.env.NODE_DEBUG || '';
    set = set.toUpperCase();
    if (!debugs[set]) {
        if (new RegExp('\\b' + set + '\\b', 'i').test(debugEnviron)) {
            var pid = process.pid;
            debugs[set] = function () {
                var msg = exports.format.apply(exports, arguments);
                console.error('%s %d: %s', set, pid, msg);
            };
        }
        else {
            debugs[set] = function () { };
        }
    }
    return debugs[set];
};
export const isBuffer = _dereq_('./support/isBuffer');
export const log = function () {
    console.log('%s - %s', timestamp(), exports.format.apply(exports, arguments));
};
export const _extend = function (origin, add) {
    if (!add || !isObject(add))
        return origin;
    var keys = Object.keys(add);
    var i = keys.length;
    while (i--) {
        origin[keys[i]] = add[keys[i]];
    }
    return origin;
};
export { Range };
export { EventEmitter };
export { Anchor };
export { Document };
export { Mirror };
export { ElementStack };
export { EntityParser };
export { InputStream };
export { StackItem };
export { Tokenizer };
export { TreeBuilder };
export { SAXParser };
export { SAXTreeBuilder };
export { TreeParser };
export { inspect };
export { isArray };
export { isBoolean };
export { isNull };
export { isNullOrUndefined };
export { isNumber };
export { isString };
export { isSymbol };
export { isUndefined };
export { isRegExp };
export { isObject };
export { isDate };
export { isError };
export { isFunction };
export { isPrimitive };
export default (function e(t, n, r) { function s(o, u) { if (!n[o]) {
    if (!t[o]) {
        var a = typeof require == "function" && require;
        if (!u && a)
            return a(o, !0);
        if (i)
            return i(o, !0);
        throw new Error("Cannot find module '" + o + "'");
    }
    var f = n[o] = { exports: {} };
    t[o][0].call(f.exports, function (e) { var n = t[o][1][e]; return s(n ? n : e); }, f, f.exports, e, t, n, r);
} return n[o].exports; } var i = typeof require == "function" && require; for (var o = 0; o < r.length; o++)
    s(r[o]); return s; })({
    1: [function (_dereq_, module, exports) {
            function isScopeMarker(node) {
                if (node.namespaceURI === "http://www.w3.org/1999/xhtml") {
                    return node.localName === "applet"
                        || node.localName === "caption"
                        || node.localName === "marquee"
                        || node.localName === "object"
                        || node.localName === "table"
                        || node.localName === "td"
                        || node.localName === "th";
                }
                if (node.namespaceURI === "http://www.w3.org/1998/Math/MathML") {
                    return node.localName === "mi"
                        || node.localName === "mo"
                        || node.localName === "mn"
                        || node.localName === "ms"
                        || node.localName === "mtext"
                        || node.localName === "annotation-xml";
                }
                if (node.namespaceURI === "http://www.w3.org/2000/svg") {
                    return node.localName === "foreignObject"
                        || node.localName === "desc"
                        || node.localName === "title";
                }
            }
            function isListItemScopeMarker(node) {
                return isScopeMarker(node)
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'ol')
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'ul');
            }
            function isTableScopeMarker(node) {
                return (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'table')
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'html');
            }
            function isTableBodyScopeMarker(node) {
                return (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'tbody')
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'tfoot')
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'thead')
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'html');
            }
            function isTableRowScopeMarker(node) {
                return (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'tr')
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'html');
            }
            function isButtonScopeMarker(node) {
                return isScopeMarker(node)
                    || (node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'button');
            }
            function isSelectScopeMarker(node) {
                return !(node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'optgroup')
                    && !(node.namespaceURI === "http://www.w3.org/1999/xhtml" && node.localName === 'option');
            }
            function ElementStack() {
                this.elements = [];
                this.rootNode = null;
                this.headElement = null;
                this.bodyElement = null;
            }
            ElementStack.prototype._inScope = function (localName, isMarker) {
                for (var i = this.elements.length - 1; i >= 0; i--) {
                    var node = this.elements[i];
                    if (node.localName === localName)
                        return true;
                    if (isMarker(node))
                        return false;
                }
            };
            ElementStack.prototype.push = function (item) {
                this.elements.push(item);
            };
            ElementStack.prototype.pushHtmlElement = function (item) {
                this.rootNode = item.node;
                this.push(item);
            };
            ElementStack.prototype.pushHeadElement = function (item) {
                this.headElement = item.node;
                this.push(item);
            };
            ElementStack.prototype.pushBodyElement = function (item) {
                this.bodyElement = item.node;
                this.push(item);
            };
            ElementStack.prototype.pop = function () {
                return this.elements.pop();
            };
            ElementStack.prototype.remove = function (item) {
                this.elements.splice(this.elements.indexOf(item), 1);
            };
            ElementStack.prototype.popUntilPopped = function (localName) {
                var element;
                do {
                    element = this.pop();
                } while (element.localName != localName);
            };
            ElementStack.prototype.popUntilTableScopeMarker = function () {
                while (!isTableScopeMarker(this.top))
                    this.pop();
            };
            ElementStack.prototype.popUntilTableBodyScopeMarker = function () {
                while (!isTableBodyScopeMarker(this.top))
                    this.pop();
            };
            ElementStack.prototype.popUntilTableRowScopeMarker = function () {
                while (!isTableRowScopeMarker(this.top))
                    this.pop();
            };
            ElementStack.prototype.item = function (index) {
                return this.elements[index];
            };
            ElementStack.prototype.contains = function (element) {
                return this.elements.indexOf(element) !== -1;
            };
            ElementStack.prototype.inScope = function (localName) {
                return this._inScope(localName, isScopeMarker);
            };
            ElementStack.prototype.inListItemScope = function (localName) {
                return this._inScope(localName, isListItemScopeMarker);
            };
            ElementStack.prototype.inTableScope = function (localName) {
                return this._inScope(localName, isTableScopeMarker);
            };
            ElementStack.prototype.inButtonScope = function (localName) {
                return this._inScope(localName, isButtonScopeMarker);
            };
            ElementStack.prototype.inSelectScope = function (localName) {
                return this._inScope(localName, isSelectScopeMarker);
            };
            ElementStack.prototype.hasNumberedHeaderElementInScope = function () {
                for (var i = this.elements.length - 1; i >= 0; i--) {
                    var node = this.elements[i];
                    if (node.isNumberedHeader())
                        return true;
                    if (isScopeMarker(node))
                        return false;
                }
            };
            ElementStack.prototype.furthestBlockForFormattingElement = function (element) {
                var furthestBlock = null;
                for (var i = this.elements.length - 1; i >= 0; i--) {
                    var node = this.elements[i];
                    if (node.node === element)
                        break;
                    if (node.isSpecial())
                        furthestBlock = node;
                }
                return furthestBlock;
            };
            ElementStack.prototype.findIndex = function (localName) {
                for (var i = this.elements.length - 1; i >= 0; i--) {
                    if (this.elements[i].localName == localName)
                        return i;
                }
                return -1;
            };
            ElementStack.prototype.remove_openElements_until = function (callback) {
                var finished = false;
                var element;
                while (!finished) {
                    element = this.elements.pop();
                    finished = callback(element);
                }
                return element;
            };
            Object.defineProperty(ElementStack.prototype, 'top', {
                get: function () {
                    return this.elements[this.elements.length - 1];
                }
            });
            Object.defineProperty(ElementStack.prototype, 'length', {
                get: function () {
                    return this.elements.length;
                }
            });
        },
        {}],
    2: [function (_dereq_, module, exports) {
            var entities = _dereq_('html5-entities');
            var InputStream = _dereq_('./InputStream').InputStream;
            var namedEntityPrefixes = {};
            Object.keys(entities).forEach(function (entityKey) {
                for (var i = 0; i < entityKey.length; i++) {
                    namedEntityPrefixes[entityKey.substring(0, i + 1)] = true;
                }
            });
            function isAlphaNumeric(c) {
                return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
            }
            function isHexDigit(c) {
                return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
            }
            function isDecimalDigit(c) {
                return (c >= '0' && c <= '9');
            }
            var EntityParser = {};
            EntityParser.consumeEntity = function (buffer, tokenizer, additionalAllowedCharacter) {
                var decodedCharacter = '';
                var consumedCharacters = '';
                var ch = buffer.char();
                if (ch === InputStream.EOF)
                    return false;
                consumedCharacters += ch;
                if (ch == '\t' || ch == '\n' || ch == '\v' || ch == ' ' || ch == '<' || ch == '&') {
                    buffer.unget(consumedCharacters);
                    return false;
                }
                if (additionalAllowedCharacter === ch) {
                    buffer.unget(consumedCharacters);
                    return false;
                }
                if (ch == '#') {
                    ch = buffer.shift(1);
                    if (ch === InputStream.EOF) {
                        tokenizer._parseError("expected-numeric-entity-but-got-eof");
                        buffer.unget(consumedCharacters);
                        return false;
                    }
                    consumedCharacters += ch;
                    var radix = 10;
                    var isDigit = isDecimalDigit;
                    if (ch == 'x' || ch == 'X') {
                        radix = 16;
                        isDigit = isHexDigit;
                        ch = buffer.shift(1);
                        if (ch === InputStream.EOF) {
                            tokenizer._parseError("expected-numeric-entity-but-got-eof");
                            buffer.unget(consumedCharacters);
                            return false;
                        }
                        consumedCharacters += ch;
                    }
                    if (isDigit(ch)) {
                        var code = '';
                        while (ch !== InputStream.EOF && isDigit(ch)) {
                            code += ch;
                            ch = buffer.char();
                        }
                        code = parseInt(code, radix);
                        var replacement = this.replaceEntityNumbers(code);
                        if (replacement) {
                            tokenizer._parseError("invalid-numeric-entity-replaced");
                            code = replacement;
                        }
                        if (code > 0xFFFF && code <= 0x10FFFF) {
                            code -= 0x10000;
                            var first = ((0xffc00 & code) >> 10) + 0xD800;
                            var second = (0x3ff & code) + 0xDC00;
                            decodedCharacter = String.fromCharCode(first, second);
                        }
                        else
                            decodedCharacter = String.fromCharCode(code);
                        if (ch !== ';') {
                            tokenizer._parseError("numeric-entity-without-semicolon");
                            buffer.unget(ch);
                        }
                        return decodedCharacter;
                    }
                    buffer.unget(consumedCharacters);
                    tokenizer._parseError("expected-numeric-entity");
                    return false;
                }
                if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
                    var mostRecentMatch = '';
                    while (namedEntityPrefixes[consumedCharacters]) {
                        if (entities[consumedCharacters]) {
                            mostRecentMatch = consumedCharacters;
                        }
                        if (ch == ';')
                            break;
                        ch = buffer.char();
                        if (ch === InputStream.EOF)
                            break;
                        consumedCharacters += ch;
                    }
                    if (!mostRecentMatch) {
                        tokenizer._parseError("expected-named-entity");
                        buffer.unget(consumedCharacters);
                        return false;
                    }
                    decodedCharacter = entities[mostRecentMatch];
                    if (ch === ';' || !additionalAllowedCharacter || !(isAlphaNumeric(ch) || ch === '=')) {
                        if (consumedCharacters.length > mostRecentMatch.length) {
                            buffer.unget(consumedCharacters.substring(mostRecentMatch.length));
                        }
                        if (ch !== ';') {
                            tokenizer._parseError("named-entity-without-semicolon");
                        }
                        return decodedCharacter;
                    }
                    buffer.unget(consumedCharacters);
                    return false;
                }
            };
            EntityParser.replaceEntityNumbers = function (c) {
                switch (c) {
                    case 0x00: return 0xFFFD; // REPLACEMENT CHARACTER
                    case 0x13: return 0x0010; // Carriage return
                    case 0x80: return 0x20AC; // EURO SIGN
                    case 0x81: return 0x0081; // <control>
                    case 0x82: return 0x201A; // SINGLE LOW-9 QUOTATION MARK
                    case 0x83: return 0x0192; // LATIN SMALL LETTER F WITH HOOK
                    case 0x84: return 0x201E; // DOUBLE LOW-9 QUOTATION MARK
                    case 0x85: return 0x2026; // HORIZONTAL ELLIPSIS
                    case 0x86: return 0x2020; // DAGGER
                    case 0x87: return 0x2021; // DOUBLE DAGGER
                    case 0x88: return 0x02C6; // MODIFIER LETTER CIRCUMFLEX ACCENT
                    case 0x89: return 0x2030; // PER MILLE SIGN
                    case 0x8A: return 0x0160; // LATIN CAPITAL LETTER S WITH CARON
                    case 0x8B: return 0x2039; // SINGLE LEFT-POINTING ANGLE QUOTATION MARK
                    case 0x8C: return 0x0152; // LATIN CAPITAL LIGATURE OE
                    case 0x8D: return 0x008D; // <control>
                    case 0x8E: return 0x017D; // LATIN CAPITAL LETTER Z WITH CARON
                    case 0x8F: return 0x008F; // <control>
                    case 0x90: return 0x0090; // <control>
                    case 0x91: return 0x2018; // LEFT SINGLE QUOTATION MARK
                    case 0x92: return 0x2019; // RIGHT SINGLE QUOTATION MARK
                    case 0x93: return 0x201C; // LEFT DOUBLE QUOTATION MARK
                    case 0x94: return 0x201D; // RIGHT DOUBLE QUOTATION MARK
                    case 0x95: return 0x2022; // BULLET
                    case 0x96: return 0x2013; // EN DASH
                    case 0x97: return 0x2014; // EM DASH
                    case 0x98: return 0x02DC; // SMALL TILDE
                    case 0x99: return 0x2122; // TRADE MARK SIGN
                    case 0x9A: return 0x0161; // LATIN SMALL LETTER S WITH CARON
                    case 0x9B: return 0x203A; // SINGLE RIGHT-POINTING ANGLE QUOTATION MARK
                    case 0x9C: return 0x0153; // LATIN SMALL LIGATURE OE
                    case 0x9D: return 0x009D; // <control>
                    case 0x9E: return 0x017E; // LATIN SMALL LETTER Z WITH CARON
                    case 0x9F: return 0x0178; // LATIN CAPITAL LETTER Y WITH DIAERESIS
                    default:
                        if ((c >= 0xD800 && c <= 0xDFFF) || c > 0x10FFFF) {
                            return 0xFFFD;
                        }
                        else if ((c >= 0x0001 && c <= 0x0008) || (c >= 0x000E && c <= 0x001F) ||
                            (c >= 0x007F && c <= 0x009F) || (c >= 0xFDD0 && c <= 0xFDEF) ||
                            c == 0x000B || c == 0xFFFE || c == 0x1FFFE || c == 0x2FFFFE ||
                            c == 0x2FFFF || c == 0x3FFFE || c == 0x3FFFF || c == 0x4FFFE ||
                            c == 0x4FFFF || c == 0x5FFFE || c == 0x5FFFF || c == 0x6FFFE ||
                            c == 0x6FFFF || c == 0x7FFFE || c == 0x7FFFF || c == 0x8FFFE ||
                            c == 0x8FFFF || c == 0x9FFFE || c == 0x9FFFF || c == 0xAFFFE ||
                            c == 0xAFFFF || c == 0xBFFFE || c == 0xBFFFF || c == 0xCFFFE ||
                            c == 0xCFFFF || c == 0xDFFFE || c == 0xDFFFF || c == 0xEFFFE ||
                            c == 0xEFFFF || c == 0xFFFFE || c == 0xFFFFF || c == 0x10FFFE ||
                            c == 0x10FFFF) {
                            return c;
                        }
                }
            };
        },
        { "./InputStream": 3, "html5-entities": 12 }],
    3: [function (_dereq_, module, exports) {
            function InputStream() {
                this.data = '';
                this.start = 0;
                this.committed = 0;
                this.eof = false;
                this.lastLocation = { line: 0, column: 0 };
            }
            InputStream.EOF = -1;
            InputStream.DRAIN = -2;
            InputStream.prototype = {
                slice: function () {
                    if (this.start >= this.data.length) {
                        if (!this.eof)
                            throw InputStream.DRAIN;
                        return InputStream.EOF;
                    }
                    return this.data.slice(this.start, this.data.length);
                },
                char: function () {
                    if (!this.eof && this.start >= this.data.length - 1)
                        throw InputStream.DRAIN;
                    if (this.start >= this.data.length) {
                        return InputStream.EOF;
                    }
                    var ch = this.data[this.start++];
                    if (ch === '\r')
                        ch = '\n';
                    return ch;
                },
                advance: function (amount) {
                    this.start += amount;
                    if (this.start >= this.data.length) {
                        if (!this.eof)
                            throw InputStream.DRAIN;
                        return InputStream.EOF;
                    }
                    else {
                        if (this.committed > this.data.length / 2) {
                            this.lastLocation = this.location();
                            this.data = this.data.slice(this.committed);
                            this.start = this.start - this.committed;
                            this.committed = 0;
                        }
                    }
                },
                matchWhile: function (re) {
                    if (this.eof && this.start >= this.data.length)
                        return '';
                    var r = new RegExp("^" + re + "+");
                    var m = r.exec(this.slice());
                    if (m) {
                        if (!this.eof && m[0].length == this.data.length - this.start)
                            throw InputStream.DRAIN;
                        this.advance(m[0].length);
                        return m[0];
                    }
                    else {
                        return '';
                    }
                },
                matchUntil: function (re) {
                    var m, s;
                    s = this.slice();
                    if (s === InputStream.EOF) {
                        return '';
                    }
                    else if (m = new RegExp(re + (this.eof ? "|$" : "")).exec(s)) {
                        var t = this.data.slice(this.start, this.start + m.index);
                        this.advance(m.index);
                        return t.replace(/\r/g, '\n').replace(/\n{2,}/g, '\n');
                    }
                    else {
                        throw InputStream.DRAIN;
                    }
                },
                append: function (data) {
                    this.data += data;
                },
                shift: function (n) {
                    if (!this.eof && this.start + n >= this.data.length)
                        throw InputStream.DRAIN;
                    if (this.eof && this.start >= this.data.length)
                        return InputStream.EOF;
                    var d = this.data.slice(this.start, this.start + n).toString();
                    this.advance(Math.min(n, this.data.length - this.start));
                    return d;
                },
                peek: function (n) {
                    if (!this.eof && this.start + n >= this.data.length)
                        throw InputStream.DRAIN;
                    if (this.eof && this.start >= this.data.length)
                        return InputStream.EOF;
                    return this.data.slice(this.start, Math.min(this.start + n, this.data.length)).toString();
                },
                length: function () {
                    return this.data.length - this.start - 1;
                },
                unget: function (d) {
                    if (d === InputStream.EOF)
                        return;
                    this.start -= (d.length);
                },
                undo: function () {
                    this.start = this.committed;
                },
                commit: function () {
                    this.committed = this.start;
                },
                location: function () {
                    var lastLine = this.lastLocation.line;
                    var lastColumn = this.lastLocation.column;
                    var read = this.data.slice(0, this.committed);
                    var newlines = read.match(/\n/g);
                    var line = newlines ? lastLine + newlines.length : lastLine;
                    var column = newlines ? read.length - read.lastIndexOf('\n') - 1 : lastColumn + read.length;
                    return { line: line, column: column };
                }
            };
        },
        {}],
    4: [function (_dereq_, module, exports) {
            var SpecialElements = {
                "http://www.w3.org/1999/xhtml": [
                    'address',
                    'applet',
                    'area',
                    'article',
                    'aside',
                    'base',
                    'basefont',
                    'bgsound',
                    'blockquote',
                    'body',
                    'br',
                    'button',
                    'caption',
                    'center',
                    'col',
                    'colgroup',
                    'dd',
                    'details',
                    'dir',
                    'div',
                    'dl',
                    'dt',
                    'embed',
                    'fieldset',
                    'figcaption',
                    'figure',
                    'footer',
                    'form',
                    'frame',
                    'frameset',
                    'h1',
                    'h2',
                    'h3',
                    'h4',
                    'h5',
                    'h6',
                    'head',
                    'header',
                    'hgroup',
                    'hr',
                    'html',
                    'iframe',
                    'img',
                    'input',
                    'isindex',
                    'li',
                    'link',
                    'listing',
                    'main',
                    'marquee',
                    'menu',
                    'menuitem',
                    'meta',
                    'nav',
                    'noembed',
                    'noframes',
                    'noscript',
                    'object',
                    'ol',
                    'p',
                    'param',
                    'plaintext',
                    'pre',
                    'script',
                    'section',
                    'select',
                    'source',
                    'style',
                    'summary',
                    'table',
                    'tbody',
                    'td',
                    'textarea',
                    'tfoot',
                    'th',
                    'thead',
                    'title',
                    'tr',
                    'track',
                    'ul',
                    'wbr',
                    'xmp'
                ],
                "http://www.w3.org/1998/Math/MathML": [
                    'mi',
                    'mo',
                    'mn',
                    'ms',
                    'mtext',
                    'annotation-xml'
                ],
                "http://www.w3.org/2000/svg": [
                    'foreignObject',
                    'desc',
                    'title'
                ]
            };
            function StackItem(namespaceURI, localName, attributes, node) {
                this.localName = localName;
                this.namespaceURI = namespaceURI;
                this.attributes = attributes;
                this.node = node;
            }
            StackItem.prototype.isSpecial = function () {
                return this.namespaceURI in SpecialElements &&
                    SpecialElements[this.namespaceURI].indexOf(this.localName) > -1;
            };
            StackItem.prototype.isFosterParenting = function () {
                if (this.namespaceURI === "http://www.w3.org/1999/xhtml") {
                    return this.localName === 'table' ||
                        this.localName === 'tbody' ||
                        this.localName === 'tfoot' ||
                        this.localName === 'thead' ||
                        this.localName === 'tr';
                }
                return false;
            };
            StackItem.prototype.isNumberedHeader = function () {
                if (this.namespaceURI === "http://www.w3.org/1999/xhtml") {
                    return this.localName === 'h1' ||
                        this.localName === 'h2' ||
                        this.localName === 'h3' ||
                        this.localName === 'h4' ||
                        this.localName === 'h5' ||
                        this.localName === 'h6';
                }
                return false;
            };
            StackItem.prototype.isForeign = function () {
                return this.namespaceURI != "http://www.w3.org/1999/xhtml";
            };
            function getAttribute(item, name) {
                for (var i = 0; i < item.attributes.length; i++) {
                    if (item.attributes[i].nodeName == name)
                        return item.attributes[i].nodeValue;
                }
                return null;
            }
            StackItem.prototype.isHtmlIntegrationPoint = function () {
                if (this.namespaceURI === "http://www.w3.org/1998/Math/MathML") {
                    if (this.localName !== "annotation-xml")
                        return false;
                    var encoding = getAttribute(this, 'encoding');
                    if (!encoding)
                        return false;
                    encoding = encoding.toLowerCase();
                    return encoding === "text/html" || encoding === "application/xhtml+xml";
                }
                if (this.namespaceURI === "http://www.w3.org/2000/svg") {
                    return this.localName === "foreignObject"
                        || this.localName === "desc"
                        || this.localName === "title";
                }
                return false;
            };
            StackItem.prototype.isMathMLTextIntegrationPoint = function () {
                if (this.namespaceURI === "http://www.w3.org/1998/Math/MathML") {
                    return this.localName === "mi"
                        || this.localName === "mo"
                        || this.localName === "mn"
                        || this.localName === "ms"
                        || this.localName === "mtext";
                }
                return false;
            };
        },
        {}],
    5: [function (_dereq_, module, exports) {
            var InputStream = _dereq_('./InputStream').InputStream;
            var EntityParser = _dereq_('./EntityParser').EntityParser;
            function isWhitespace(c) {
                return c === " " || c === "\n" || c === "\t" || c === "\r" || c === "\f";
            }
            function isAlpha(c) {
                return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z');
            }
            function Tokenizer(tokenHandler) {
                this._tokenHandler = tokenHandler;
                this._state = Tokenizer.DATA;
                this._inputStream = new InputStream();
                this._currentToken = null;
                this._temporaryBuffer = '';
                this._additionalAllowedCharacter = '';
            }
            Tokenizer.prototype._parseError = function (code, args) {
                this._tokenHandler.parseError(code, args);
            };
            Tokenizer.prototype._emitToken = function (token) {
                if (token.type === 'StartTag') {
                    for (var i = 1; i < token.data.length; i++) {
                        if (!token.data[i].nodeName)
                            token.data.splice(i--, 1);
                    }
                }
                else if (token.type === 'EndTag') {
                    if (token.selfClosing) {
                        this._parseError('self-closing-flag-on-end-tag');
                    }
                    if (token.data.length !== 0) {
                        this._parseError('attributes-in-end-tag');
                    }
                }
                this._tokenHandler.processToken(token);
                if (token.type === 'StartTag' && token.selfClosing && !this._tokenHandler.isSelfClosingFlagAcknowledged()) {
                    this._parseError('non-void-element-with-trailing-solidus', { name: token.name });
                }
            };
            Tokenizer.prototype._emitCurrentToken = function () {
                this._state = Tokenizer.DATA;
                this._emitToken(this._currentToken);
            };
            Tokenizer.prototype._currentAttribute = function () {
                return this._currentToken.data[this._currentToken.data.length - 1];
            };
            Tokenizer.prototype.setState = function (state) {
                this._state = state;
            };
            Tokenizer.prototype.tokenize = function (source) {
                Tokenizer.DATA = data_state;
                Tokenizer.RCDATA = rcdata_state;
                Tokenizer.RAWTEXT = rawtext_state;
                Tokenizer.SCRIPT_DATA = script_data_state;
                Tokenizer.PLAINTEXT = plaintext_state;
                this._state = Tokenizer.DATA;
                this._inputStream.append(source);
                this._tokenHandler.startTokenization(this);
                this._inputStream.eof = true;
                var tokenizer = this;
                while (this._state.call(this, this._inputStream))
                    ;
                function data_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._emitToken({ type: 'EOF', data: null });
                        return false;
                    }
                    else if (data === '&') {
                        tokenizer.setState(character_reference_in_data_state);
                    }
                    else if (data === '<') {
                        tokenizer.setState(tag_open_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        buffer.commit();
                    }
                    else {
                        var chars = buffer.matchUntil("&|<|\u0000");
                        tokenizer._emitToken({ type: 'Characters', data: data + chars });
                        buffer.commit();
                    }
                    return true;
                }
                function character_reference_in_data_state(buffer) {
                    var character = EntityParser.consumeEntity(buffer, tokenizer);
                    tokenizer.setState(data_state);
                    tokenizer._emitToken({ type: 'Characters', data: character || '&' });
                    return true;
                }
                function rcdata_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._emitToken({ type: 'EOF', data: null });
                        return false;
                    }
                    else if (data === '&') {
                        tokenizer.setState(character_reference_in_rcdata_state);
                    }
                    else if (data === '<') {
                        tokenizer.setState(rcdata_less_than_sign_state);
                    }
                    else if (data === "\u0000") {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        buffer.commit();
                    }
                    else {
                        var chars = buffer.matchUntil("&|<|\u0000");
                        tokenizer._emitToken({ type: 'Characters', data: data + chars });
                        buffer.commit();
                    }
                    return true;
                }
                function character_reference_in_rcdata_state(buffer) {
                    var character = EntityParser.consumeEntity(buffer, tokenizer);
                    tokenizer.setState(rcdata_state);
                    tokenizer._emitToken({ type: 'Characters', data: character || '&' });
                    return true;
                }
                function rawtext_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._emitToken({ type: 'EOF', data: null });
                        return false;
                    }
                    else if (data === '<') {
                        tokenizer.setState(rawtext_less_than_sign_state);
                    }
                    else if (data === "\u0000") {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        buffer.commit();
                    }
                    else {
                        var chars = buffer.matchUntil("<|\u0000");
                        tokenizer._emitToken({ type: 'Characters', data: data + chars });
                    }
                    return true;
                }
                function plaintext_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._emitToken({ type: 'EOF', data: null });
                        return false;
                    }
                    else if (data === "\u0000") {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        buffer.commit();
                    }
                    else {
                        var chars = buffer.matchUntil("\u0000");
                        tokenizer._emitToken({ type: 'Characters', data: data + chars });
                    }
                    return true;
                }
                function script_data_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._emitToken({ type: 'EOF', data: null });
                        return false;
                    }
                    else if (data === '<') {
                        tokenizer.setState(script_data_less_than_sign_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        buffer.commit();
                    }
                    else {
                        var chars = buffer.matchUntil("<|\u0000");
                        tokenizer._emitToken({ type: 'Characters', data: data + chars });
                    }
                    return true;
                }
                function rcdata_less_than_sign_state(buffer) {
                    var data = buffer.char();
                    if (data === "/") {
                        this._temporaryBuffer = '';
                        tokenizer.setState(rcdata_end_tag_open_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        buffer.unget(data);
                        tokenizer.setState(rcdata_state);
                    }
                    return true;
                }
                function rcdata_end_tag_open_state(buffer) {
                    var data = buffer.char();
                    if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        tokenizer.setState(rcdata_end_tag_name_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' });
                        buffer.unget(data);
                        tokenizer.setState(rcdata_state);
                    }
                    return true;
                }
                function rcdata_end_tag_name_state(buffer) {
                    var appropriate = tokenizer._currentToken && (tokenizer._currentToken.name === this._temporaryBuffer.toLowerCase());
                    var data = buffer.char();
                    if (isWhitespace(data) && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: this._temporaryBuffer, data: [], selfClosing: false };
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (data === '/' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: this._temporaryBuffer, data: [], selfClosing: false };
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === '>' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: this._temporaryBuffer, data: [], selfClosing: false };
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        buffer.commit();
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' + this._temporaryBuffer });
                        buffer.unget(data);
                        tokenizer.setState(rcdata_state);
                    }
                    return true;
                }
                function rawtext_less_than_sign_state(buffer) {
                    var data = buffer.char();
                    if (data === "/") {
                        this._temporaryBuffer = '';
                        tokenizer.setState(rawtext_end_tag_open_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        buffer.unget(data);
                        tokenizer.setState(rawtext_state);
                    }
                    return true;
                }
                function rawtext_end_tag_open_state(buffer) {
                    var data = buffer.char();
                    if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        tokenizer.setState(rawtext_end_tag_name_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' });
                        buffer.unget(data);
                        tokenizer.setState(rawtext_state);
                    }
                    return true;
                }
                function rawtext_end_tag_name_state(buffer) {
                    var appropriate = tokenizer._currentToken && (tokenizer._currentToken.name === this._temporaryBuffer.toLowerCase());
                    var data = buffer.char();
                    if (isWhitespace(data) && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: this._temporaryBuffer, data: [], selfClosing: false };
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (data === '/' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: this._temporaryBuffer, data: [], selfClosing: false };
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === '>' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: this._temporaryBuffer, data: [], selfClosing: false };
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        buffer.commit();
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' + this._temporaryBuffer });
                        buffer.unget(data);
                        tokenizer.setState(rawtext_state);
                    }
                    return true;
                }
                function script_data_less_than_sign_state(buffer) {
                    var data = buffer.char();
                    if (data === "/") {
                        this._temporaryBuffer = '';
                        tokenizer.setState(script_data_end_tag_open_state);
                    }
                    else if (data === '!') {
                        tokenizer._emitToken({ type: 'Characters', data: '<!' });
                        tokenizer.setState(script_data_escape_start_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        buffer.unget(data);
                        tokenizer.setState(script_data_state);
                    }
                    return true;
                }
                function script_data_end_tag_open_state(buffer) {
                    var data = buffer.char();
                    if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        tokenizer.setState(script_data_end_tag_name_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' });
                        buffer.unget(data);
                        tokenizer.setState(script_data_state);
                    }
                    return true;
                }
                function script_data_end_tag_name_state(buffer) {
                    var appropriate = tokenizer._currentToken && (tokenizer._currentToken.name === this._temporaryBuffer.toLowerCase());
                    var data = buffer.char();
                    if (isWhitespace(data) && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: 'script', data: [], selfClosing: false };
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (data === '/' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: 'script', data: [], selfClosing: false };
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === '>' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: 'script', data: [], selfClosing: false };
                        tokenizer._emitCurrentToken();
                    }
                    else if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        buffer.commit();
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' + this._temporaryBuffer });
                        buffer.unget(data);
                        tokenizer.setState(script_data_state);
                    }
                    return true;
                }
                function script_data_escape_start_state(buffer) {
                    var data = buffer.char();
                    if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        tokenizer.setState(script_data_escape_start_dash_state);
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(script_data_state);
                    }
                    return true;
                }
                function script_data_escape_start_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        tokenizer.setState(script_data_escaped_dash_dash_state);
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(script_data_state);
                    }
                    return true;
                }
                function script_data_escaped_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        tokenizer.setState(script_data_escaped_dash_state);
                    }
                    else if (data === '<') {
                        tokenizer.setState(script_data_escaped_less_then_sign_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        buffer.commit();
                    }
                    else {
                        var chars = buffer.matchUntil('<|-|\u0000');
                        tokenizer._emitToken({ type: 'Characters', data: data + chars });
                    }
                    return true;
                }
                function script_data_escaped_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        tokenizer.setState(script_data_escaped_dash_dash_state);
                    }
                    else if (data === '<') {
                        tokenizer.setState(script_data_escaped_less_then_sign_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        tokenizer.setState(script_data_escaped_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        tokenizer.setState(script_data_escaped_state);
                    }
                    return true;
                }
                function script_data_escaped_dash_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError('eof-in-script');
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '<') {
                        tokenizer.setState(script_data_escaped_less_then_sign_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitToken({ type: 'Characters', data: '>' });
                        tokenizer.setState(script_data_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        tokenizer.setState(script_data_escaped_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        tokenizer.setState(script_data_escaped_state);
                    }
                    return true;
                }
                function script_data_escaped_less_then_sign_state(buffer) {
                    var data = buffer.char();
                    if (data === '/') {
                        this._temporaryBuffer = '';
                        tokenizer.setState(script_data_escaped_end_tag_open_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._emitToken({ type: 'Characters', data: '<' + data });
                        this._temporaryBuffer = data;
                        tokenizer.setState(script_data_double_escape_start_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        buffer.unget(data);
                        tokenizer.setState(script_data_escaped_state);
                    }
                    return true;
                }
                function script_data_escaped_end_tag_open_state(buffer) {
                    var data = buffer.char();
                    if (isAlpha(data)) {
                        this._temporaryBuffer = data;
                        tokenizer.setState(script_data_escaped_end_tag_name_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' });
                        buffer.unget(data);
                        tokenizer.setState(script_data_escaped_state);
                    }
                    return true;
                }
                function script_data_escaped_end_tag_name_state(buffer) {
                    var appropriate = tokenizer._currentToken && (tokenizer._currentToken.name === this._temporaryBuffer.toLowerCase());
                    var data = buffer.char();
                    if (isWhitespace(data) && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: 'script', data: [], selfClosing: false };
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (data === '/' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: 'script', data: [], selfClosing: false };
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === '>' && appropriate) {
                        tokenizer._currentToken = { type: 'EndTag', name: 'script', data: [], selfClosing: false };
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isAlpha(data)) {
                        this._temporaryBuffer += data;
                        buffer.commit();
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: '</' + this._temporaryBuffer });
                        buffer.unget(data);
                        tokenizer.setState(script_data_escaped_state);
                    }
                    return true;
                }
                function script_data_double_escape_start_state(buffer) {
                    var data = buffer.char();
                    if (isWhitespace(data) || data === '/' || data === '>') {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        if (this._temporaryBuffer.toLowerCase() === 'script')
                            tokenizer.setState(script_data_double_escaped_state);
                        else
                            tokenizer.setState(script_data_escaped_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        this._temporaryBuffer += data;
                        buffer.commit();
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(script_data_escaped_state);
                    }
                    return true;
                }
                function script_data_double_escaped_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError('eof-in-script');
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        tokenizer.setState(script_data_double_escaped_dash_state);
                    }
                    else if (data === '<') {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        tokenizer.setState(script_data_double_escaped_less_than_sign_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError('invalid-codepoint');
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        buffer.commit();
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        buffer.commit();
                    }
                    return true;
                }
                function script_data_double_escaped_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError('eof-in-script');
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        tokenizer.setState(script_data_double_escaped_dash_dash_state);
                    }
                    else if (data === '<') {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        tokenizer.setState(script_data_double_escaped_less_than_sign_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError('invalid-codepoint');
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        tokenizer.setState(script_data_double_escaped_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        tokenizer.setState(script_data_double_escaped_state);
                    }
                    return true;
                }
                function script_data_double_escaped_dash_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError('eof-in-script');
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer._emitToken({ type: 'Characters', data: '-' });
                        buffer.commit();
                    }
                    else if (data === '<') {
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        tokenizer.setState(script_data_double_escaped_less_than_sign_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitToken({ type: 'Characters', data: '>' });
                        tokenizer.setState(script_data_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError('invalid-codepoint');
                        tokenizer._emitToken({ type: 'Characters', data: '\uFFFD' });
                        tokenizer.setState(script_data_double_escaped_state);
                    }
                    else {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        tokenizer.setState(script_data_double_escaped_state);
                    }
                    return true;
                }
                function script_data_double_escaped_less_than_sign_state(buffer) {
                    var data = buffer.char();
                    if (data === '/') {
                        tokenizer._emitToken({ type: 'Characters', data: '/' });
                        this._temporaryBuffer = '';
                        tokenizer.setState(script_data_double_escape_end_state);
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(script_data_double_escaped_state);
                    }
                    return true;
                }
                function script_data_double_escape_end_state(buffer) {
                    var data = buffer.char();
                    if (isWhitespace(data) || data === '/' || data === '>') {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        if (this._temporaryBuffer.toLowerCase() === 'script')
                            tokenizer.setState(script_data_escaped_state);
                        else
                            tokenizer.setState(script_data_double_escaped_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                        this._temporaryBuffer += data;
                        buffer.commit();
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(script_data_double_escaped_state);
                    }
                    return true;
                }
                function tag_open_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("bare-less-than-sign-at-eof");
                        tokenizer._emitToken({ type: 'Characters', data: '<' });
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._currentToken = { type: 'StartTag', name: data.toLowerCase(), data: [] };
                        tokenizer.setState(tag_name_state);
                    }
                    else if (data === '!') {
                        tokenizer.setState(markup_declaration_open_state);
                    }
                    else if (data === '/') {
                        tokenizer.setState(close_tag_open_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("expected-tag-name-but-got-right-bracket");
                        tokenizer._emitToken({ type: 'Characters', data: "<>" });
                        tokenizer.setState(data_state);
                    }
                    else if (data === '?') {
                        tokenizer._parseError("expected-tag-name-but-got-question-mark");
                        buffer.unget(data);
                        tokenizer.setState(bogus_comment_state);
                    }
                    else {
                        tokenizer._parseError("expected-tag-name");
                        tokenizer._emitToken({ type: 'Characters', data: "<" });
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    return true;
                }
                function close_tag_open_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("expected-closing-tag-but-got-eof");
                        tokenizer._emitToken({ type: 'Characters', data: '</' });
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._currentToken = { type: 'EndTag', name: data.toLowerCase(), data: [] };
                        tokenizer.setState(tag_name_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("expected-closing-tag-but-got-right-bracket");
                        tokenizer.setState(data_state);
                    }
                    else {
                        tokenizer._parseError("expected-closing-tag-but-got-char", { data: data }); // param 1 is datavars:
                        buffer.unget(data);
                        tokenizer.setState(bogus_comment_state);
                    }
                    return true;
                }
                function tag_name_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError('eof-in-tag-name');
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._currentToken.name += data.toLowerCase();
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '/') {
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.name += "\uFFFD";
                    }
                    else {
                        tokenizer._currentToken.name += data;
                    }
                    buffer.commit();
                    return true;
                }
                function before_attribute_name_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("expected-attribute-name-but-got-eof");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        return true;
                    }
                    else if (isAlpha(data)) {
                        tokenizer._currentToken.data.push({ nodeName: data.toLowerCase(), nodeValue: "" });
                        tokenizer.setState(attribute_name_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '/') {
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === "'" || data === '"' || data === '=' || data === '<') {
                        tokenizer._parseError("invalid-character-in-attribute-name");
                        tokenizer._currentToken.data.push({ nodeName: data, nodeValue: "" });
                        tokenizer.setState(attribute_name_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data.push({ nodeName: "\uFFFD", nodeValue: "" });
                    }
                    else {
                        tokenizer._currentToken.data.push({ nodeName: data, nodeValue: "" });
                        tokenizer.setState(attribute_name_state);
                    }
                    return true;
                }
                function attribute_name_state(buffer) {
                    var data = buffer.char();
                    var leavingThisState = true;
                    var shouldEmit = false;
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-attribute-name");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        shouldEmit = true;
                    }
                    else if (data === '=') {
                        tokenizer.setState(before_attribute_value_state);
                    }
                    else if (isAlpha(data)) {
                        tokenizer._currentAttribute().nodeName += data.toLowerCase();
                        leavingThisState = false;
                    }
                    else if (data === '>') {
                        shouldEmit = true;
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(after_attribute_name_state);
                    }
                    else if (data === '/') {
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === "'" || data === '"') {
                        tokenizer._parseError("invalid-character-in-attribute-name");
                        tokenizer._currentAttribute().nodeName += data;
                        leavingThisState = false;
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentAttribute().nodeName += "\uFFFD";
                    }
                    else {
                        tokenizer._currentAttribute().nodeName += data;
                        leavingThisState = false;
                    }
                    if (leavingThisState) {
                        var attributes = tokenizer._currentToken.data;
                        var currentAttribute = attributes[attributes.length - 1];
                        for (var i = attributes.length - 2; i >= 0; i--) {
                            if (currentAttribute.nodeName === attributes[i].nodeName) {
                                tokenizer._parseError("duplicate-attribute", { name: currentAttribute.nodeName });
                                currentAttribute.nodeName = null;
                                break;
                            }
                        }
                        if (shouldEmit)
                            tokenizer._emitCurrentToken();
                    }
                    else {
                        buffer.commit();
                    }
                    return true;
                }
                function after_attribute_name_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("expected-end-of-tag-but-got-eof");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        return true;
                    }
                    else if (data === '=') {
                        tokenizer.setState(before_attribute_value_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                    }
                    else if (isAlpha(data)) {
                        tokenizer._currentToken.data.push({ nodeName: data, nodeValue: "" });
                        tokenizer.setState(attribute_name_state);
                    }
                    else if (data === '/') {
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else if (data === "'" || data === '"' || data === '<') {
                        tokenizer._parseError("invalid-character-after-attribute-name");
                        tokenizer._currentToken.data.push({ nodeName: data, nodeValue: "" });
                        tokenizer.setState(attribute_name_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data.push({ nodeName: "\uFFFD", nodeValue: "" });
                    }
                    else {
                        tokenizer._currentToken.data.push({ nodeName: data, nodeValue: "" });
                        tokenizer.setState(attribute_name_state);
                    }
                    return true;
                }
                function before_attribute_value_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("expected-attribute-value-but-got-eof");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        return true;
                    }
                    else if (data === '"') {
                        tokenizer.setState(attribute_value_double_quoted_state);
                    }
                    else if (data === '&') {
                        tokenizer.setState(attribute_value_unquoted_state);
                        buffer.unget(data);
                    }
                    else if (data === "'") {
                        tokenizer.setState(attribute_value_single_quoted_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("expected-attribute-value-but-got-right-bracket");
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '=' || data === '<' || data === '`') {
                        tokenizer._parseError("unexpected-character-in-unquoted-attribute-value");
                        tokenizer._currentAttribute().nodeValue += data;
                        tokenizer.setState(attribute_value_unquoted_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentAttribute().nodeValue += "\uFFFD";
                    }
                    else {
                        tokenizer._currentAttribute().nodeValue += data;
                        tokenizer.setState(attribute_value_unquoted_state);
                    }
                    return true;
                }
                function attribute_value_double_quoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-attribute-value-double-quote");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '"') {
                        tokenizer.setState(after_attribute_value_state);
                    }
                    else if (data === '&') {
                        this._additionalAllowedCharacter = '"';
                        tokenizer.setState(character_reference_in_attribute_value_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentAttribute().nodeValue += "\uFFFD";
                    }
                    else {
                        var s = buffer.matchUntil('[\0"&]');
                        data = data + s;
                        tokenizer._currentAttribute().nodeValue += data;
                    }
                    return true;
                }
                function attribute_value_single_quoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-attribute-value-single-quote");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === "'") {
                        tokenizer.setState(after_attribute_value_state);
                    }
                    else if (data === '&') {
                        this._additionalAllowedCharacter = "'";
                        tokenizer.setState(character_reference_in_attribute_value_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentAttribute().nodeValue += "\uFFFD";
                    }
                    else {
                        tokenizer._currentAttribute().nodeValue += data + buffer.matchUntil("\u0000|['&]");
                    }
                    return true;
                }
                function attribute_value_unquoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-after-attribute-value");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (data === '&') {
                        this._additionalAllowedCharacter = ">";
                        tokenizer.setState(character_reference_in_attribute_value_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '"' || data === "'" || data === '=' || data === '`' || data === '<') {
                        tokenizer._parseError("unexpected-character-in-unquoted-attribute-value");
                        tokenizer._currentAttribute().nodeValue += data;
                        buffer.commit();
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentAttribute().nodeValue += "\uFFFD";
                    }
                    else {
                        var o = buffer.matchUntil("\u0000|[" + "\t\n\v\f\x20\r" + "&<>\"'=`" + "]");
                        if (o === InputStream.EOF) {
                            tokenizer._parseError("eof-in-attribute-value-no-quotes");
                            tokenizer._emitCurrentToken();
                        }
                        buffer.commit();
                        tokenizer._currentAttribute().nodeValue += data + o;
                    }
                    return true;
                }
                function character_reference_in_attribute_value_state(buffer) {
                    var character = EntityParser.consumeEntity(buffer, tokenizer, this._additionalAllowedCharacter);
                    this._currentAttribute().nodeValue += character || '&';
                    if (this._additionalAllowedCharacter === '"')
                        tokenizer.setState(attribute_value_double_quoted_state);
                    else if (this._additionalAllowedCharacter === '\'')
                        tokenizer.setState(attribute_value_single_quoted_state);
                    else if (this._additionalAllowedCharacter === '>')
                        tokenizer.setState(attribute_value_unquoted_state);
                    return true;
                }
                function after_attribute_value_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-after-attribute-value");
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(before_attribute_name_state);
                    }
                    else if (data === '>') {
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '/') {
                        tokenizer.setState(self_closing_tag_state);
                    }
                    else {
                        tokenizer._parseError("unexpected-character-after-attribute-value");
                        buffer.unget(data);
                        tokenizer.setState(before_attribute_name_state);
                    }
                    return true;
                }
                function self_closing_tag_state(buffer) {
                    var c = buffer.char();
                    if (c === InputStream.EOF) {
                        tokenizer._parseError("unexpected-eof-after-solidus-in-tag");
                        buffer.unget(c);
                        tokenizer.setState(data_state);
                    }
                    else if (c === '>') {
                        tokenizer._currentToken.selfClosing = true;
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        tokenizer._parseError("unexpected-character-after-solidus-in-tag");
                        buffer.unget(c);
                        tokenizer.setState(before_attribute_name_state);
                    }
                    return true;
                }
                function bogus_comment_state(buffer) {
                    var data = buffer.matchUntil('>');
                    data = data.replace(/\u0000/g, "\uFFFD");
                    buffer.char();
                    tokenizer._emitToken({ type: 'Comment', data: data });
                    tokenizer.setState(data_state);
                    return true;
                }
                function markup_declaration_open_state(buffer) {
                    var chars = buffer.shift(2);
                    if (chars === '--') {
                        tokenizer._currentToken = { type: 'Comment', data: '' };
                        tokenizer.setState(comment_start_state);
                    }
                    else {
                        var newchars = buffer.shift(5);
                        if (newchars === InputStream.EOF || chars === InputStream.EOF) {
                            tokenizer._parseError("expected-dashes-or-doctype");
                            tokenizer.setState(bogus_comment_state);
                            buffer.unget(chars);
                            return true;
                        }
                        chars += newchars;
                        if (chars.toUpperCase() === 'DOCTYPE') {
                            tokenizer._currentToken = { type: 'Doctype', name: '', publicId: null, systemId: null, forceQuirks: false };
                            tokenizer.setState(doctype_state);
                        }
                        else if (tokenizer._tokenHandler.isCdataSectionAllowed() && chars === '[CDATA[') {
                            tokenizer.setState(cdata_section_state);
                        }
                        else {
                            tokenizer._parseError("expected-dashes-or-doctype");
                            buffer.unget(chars);
                            tokenizer.setState(bogus_comment_state);
                        }
                    }
                    return true;
                }
                function cdata_section_state(buffer) {
                    var data = buffer.matchUntil(']]>');
                    buffer.shift(3);
                    if (data) {
                        tokenizer._emitToken({ type: 'Characters', data: data });
                    }
                    tokenizer.setState(data_state);
                    return true;
                }
                function comment_start_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-comment");
                        tokenizer._emitToken(tokenizer._currentToken);
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer.setState(comment_start_dash_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("incorrect-comment");
                        tokenizer._emitToken(tokenizer._currentToken);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data += "\uFFFD";
                    }
                    else {
                        tokenizer._currentToken.data += data;
                        tokenizer.setState(comment_state);
                    }
                    return true;
                }
                function comment_start_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-comment");
                        tokenizer._emitToken(tokenizer._currentToken);
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer.setState(comment_end_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("incorrect-comment");
                        tokenizer._emitToken(tokenizer._currentToken);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data += "\uFFFD";
                    }
                    else {
                        tokenizer._currentToken.data += '-' + data;
                        tokenizer.setState(comment_state);
                    }
                    return true;
                }
                function comment_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-comment");
                        tokenizer._emitToken(tokenizer._currentToken);
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer.setState(comment_end_dash_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data += "\uFFFD";
                    }
                    else {
                        tokenizer._currentToken.data += data;
                        buffer.commit();
                    }
                    return true;
                }
                function comment_end_dash_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-comment-end-dash");
                        tokenizer._emitToken(tokenizer._currentToken);
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer.setState(comment_end_state);
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data += "-\uFFFD";
                        tokenizer.setState(comment_state);
                    }
                    else {
                        tokenizer._currentToken.data += '-' + data + buffer.matchUntil('\u0000|-');
                        buffer.char();
                    }
                    return true;
                }
                function comment_end_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-comment-double-dash");
                        tokenizer._emitToken(tokenizer._currentToken);
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitToken(tokenizer._currentToken);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '!') {
                        tokenizer._parseError("unexpected-bang-after-double-dash-in-comment");
                        tokenizer.setState(comment_end_bang_state);
                    }
                    else if (data === '-') {
                        tokenizer._parseError("unexpected-dash-after-double-dash-in-comment");
                        tokenizer._currentToken.data += data;
                    }
                    else if (data === '\u0000') {
                        tokenizer._parseError("invalid-codepoint");
                        tokenizer._currentToken.data += "--\uFFFD";
                        tokenizer.setState(comment_state);
                    }
                    else {
                        tokenizer._parseError("unexpected-char-in-comment");
                        tokenizer._currentToken.data += '--' + data;
                        tokenizer.setState(comment_state);
                    }
                    return true;
                }
                function comment_end_bang_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-comment-end-bang-state");
                        tokenizer._emitToken(tokenizer._currentToken);
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitToken(tokenizer._currentToken);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '-') {
                        tokenizer._currentToken.data += '--!';
                        tokenizer.setState(comment_end_dash_state);
                    }
                    else {
                        tokenizer._currentToken.data += '--!' + data;
                        tokenizer.setState(comment_state);
                    }
                    return true;
                }
                function doctype_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("expected-doctype-name-but-got-eof");
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(before_doctype_name_state);
                    }
                    else {
                        tokenizer._parseError("need-space-after-doctype");
                        buffer.unget(data);
                        tokenizer.setState(before_doctype_name_state);
                    }
                    return true;
                }
                function before_doctype_name_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("expected-doctype-name-but-got-eof");
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isWhitespace(data)) {
                    }
                    else if (data === '>') {
                        tokenizer._parseError("expected-doctype-name-but-got-right-bracket");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        if (isAlpha(data))
                            data = data.toLowerCase();
                        tokenizer._currentToken.name = data;
                        tokenizer.setState(doctype_name_state);
                    }
                    return true;
                }
                function doctype_name_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer._parseError("eof-in-doctype-name");
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(after_doctype_name_state);
                    }
                    else if (data === '>') {
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        if (isAlpha(data))
                            data = data.toLowerCase();
                        tokenizer._currentToken.name += data;
                        buffer.commit();
                    }
                    return true;
                }
                function after_doctype_name_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isWhitespace(data)) {
                    }
                    else if (data === '>') {
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        if (['p', 'P'].indexOf(data) > -1) {
                            var expected = [['u', 'U'], ['b', 'B'], ['l', 'L'], ['i', 'I'], ['c', 'C']];
                            var matched = expected.every(function (expected) {
                                data = buffer.char();
                                return expected.indexOf(data) > -1;
                            });
                            if (matched) {
                                tokenizer.setState(after_doctype_public_keyword_state);
                                return true;
                            }
                        }
                        else if (['s', 'S'].indexOf(data) > -1) {
                            var expected = [['y', 'Y'], ['s', 'S'], ['t', 'T'], ['e', 'E'], ['m', 'M']];
                            var matched = expected.every(function (expected) {
                                data = buffer.char();
                                return expected.indexOf(data) > -1;
                            });
                            if (matched) {
                                tokenizer.setState(after_doctype_system_keyword_state);
                                return true;
                            }
                        }
                        buffer.unget(data);
                        tokenizer._currentToken.forceQuirks = true;
                        if (data === InputStream.EOF) {
                            tokenizer._parseError("eof-in-doctype");
                            buffer.unget(data);
                            tokenizer.setState(data_state);
                            tokenizer._emitCurrentToken();
                        }
                        else {
                            tokenizer._parseError("expected-space-or-right-bracket-in-doctype", { data: data });
                            tokenizer.setState(bogus_doctype_state);
                        }
                    }
                    return true;
                }
                function after_doctype_public_keyword_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(before_doctype_public_identifier_state);
                    }
                    else if (data === "'" || data === '"') {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        buffer.unget(data);
                        tokenizer.setState(before_doctype_public_identifier_state);
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(before_doctype_public_identifier_state);
                    }
                    return true;
                }
                function before_doctype_public_identifier_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (isWhitespace(data)) {
                    }
                    else if (data === '"') {
                        tokenizer._currentToken.publicId = '';
                        tokenizer.setState(doctype_public_identifier_double_quoted_state);
                    }
                    else if (data === "'") {
                        tokenizer._currentToken.publicId = '';
                        tokenizer.setState(doctype_public_identifier_single_quoted_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("unexpected-end-of-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(bogus_doctype_state);
                    }
                    return true;
                }
                function doctype_public_identifier_double_quoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '"') {
                        tokenizer.setState(after_doctype_public_identifier_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("unexpected-end-of-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        tokenizer._currentToken.publicId += data;
                    }
                    return true;
                }
                function doctype_public_identifier_single_quoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === "'") {
                        tokenizer.setState(after_doctype_public_identifier_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("unexpected-end-of-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else {
                        tokenizer._currentToken.publicId += data;
                    }
                    return true;
                }
                function after_doctype_public_identifier_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(between_doctype_public_and_system_identifiers_state);
                    }
                    else if (data === '>') {
                        tokenizer.setState(data_state);
                        tokenizer._emitCurrentToken();
                    }
                    else if (data === '"') {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer._currentToken.systemId = '';
                        tokenizer.setState(doctype_system_identifier_double_quoted_state);
                    }
                    else if (data === "'") {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer._currentToken.systemId = '';
                        tokenizer.setState(doctype_system_identifier_single_quoted_state);
                    }
                    else {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(bogus_doctype_state);
                    }
                    return true;
                }
                function between_doctype_public_and_system_identifiers_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else if (data === '"') {
                        tokenizer._currentToken.systemId = '';
                        tokenizer.setState(doctype_system_identifier_double_quoted_state);
                    }
                    else if (data === "'") {
                        tokenizer._currentToken.systemId = '';
                        tokenizer.setState(doctype_system_identifier_single_quoted_state);
                    }
                    else {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(bogus_doctype_state);
                    }
                    return true;
                }
                function after_doctype_system_keyword_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                        tokenizer.setState(before_doctype_system_identifier_state);
                    }
                    else if (data === "'" || data === '"') {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        buffer.unget(data);
                        tokenizer.setState(before_doctype_system_identifier_state);
                    }
                    else {
                        buffer.unget(data);
                        tokenizer.setState(before_doctype_system_identifier_state);
                    }
                    return true;
                }
                function before_doctype_system_identifier_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                    }
                    else if (data === '"') {
                        tokenizer._currentToken.systemId = '';
                        tokenizer.setState(doctype_system_identifier_double_quoted_state);
                    }
                    else if (data === "'") {
                        tokenizer._currentToken.systemId = '';
                        tokenizer.setState(doctype_system_identifier_single_quoted_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("unexpected-end-of-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer.setState(bogus_doctype_state);
                    }
                    return true;
                }
                function doctype_system_identifier_double_quoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === '"') {
                        tokenizer.setState(after_doctype_system_identifier_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("unexpected-end-of-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else {
                        tokenizer._currentToken.systemId += data;
                    }
                    return true;
                }
                function doctype_system_identifier_single_quoted_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (data === "'") {
                        tokenizer.setState(after_doctype_system_identifier_state);
                    }
                    else if (data === '>') {
                        tokenizer._parseError("unexpected-end-of-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else {
                        tokenizer._currentToken.systemId += data;
                    }
                    return true;
                }
                function after_doctype_system_identifier_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        tokenizer._parseError("eof-in-doctype");
                        tokenizer._currentToken.forceQuirks = true;
                        tokenizer._emitCurrentToken();
                        buffer.unget(data);
                        tokenizer.setState(data_state);
                    }
                    else if (isWhitespace(data)) {
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else {
                        tokenizer._parseError("unexpected-char-in-doctype");
                        tokenizer.setState(bogus_doctype_state);
                    }
                    return true;
                }
                function bogus_doctype_state(buffer) {
                    var data = buffer.char();
                    if (data === InputStream.EOF) {
                        buffer.unget(data);
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    else if (data === '>') {
                        tokenizer._emitCurrentToken();
                        tokenizer.setState(data_state);
                    }
                    return true;
                }
            };
            Object.defineProperty(Tokenizer.prototype, 'lineNumber', {
                get: function () {
                    return this._inputStream.location().line;
                }
            });
            Object.defineProperty(Tokenizer.prototype, 'columnNumber', {
                get: function () {
                    return this._inputStream.location().column;
                }
            });
        },
        { "./EntityParser": 2, "./InputStream": 3 }],
    6: [function (_dereq_, module, exports) {
            var assert = _dereq_('assert');
            var messages = _dereq_('./messages.json');
            var constants = _dereq_('./constants');
            var EventEmitter = _dereq_('events').EventEmitter;
            var Tokenizer = _dereq_('./Tokenizer').Tokenizer;
            var ElementStack = _dereq_('./ElementStack').ElementStack;
            var StackItem = _dereq_('./StackItem').StackItem;
            var Marker = {};
            function isWhitespace(ch) {
                return ch === " " || ch === "\n" || ch === "\t" || ch === "\r" || ch === "\f";
            }
            function isWhitespaceOrReplacementCharacter(ch) {
                return isWhitespace(ch) || ch === '\uFFFD';
            }
            function isAllWhitespace(characters) {
                for (var i = 0; i < characters.length; i++) {
                    var ch = characters[i];
                    if (!isWhitespace(ch))
                        return false;
                }
                return true;
            }
            function isAllWhitespaceOrReplacementCharacters(characters) {
                for (var i = 0; i < characters.length; i++) {
                    var ch = characters[i];
                    if (!isWhitespaceOrReplacementCharacter(ch))
                        return false;
                }
                return true;
            }
            function getAttribute(node, name) {
                for (var i = 0; i < node.attributes.length; i++) {
                    var attribute = node.attributes[i];
                    if (attribute.nodeName === name) {
                        return attribute;
                    }
                }
                return null;
            }
            function CharacterBuffer(characters) {
                this.characters = characters;
                this.current = 0;
                this.end = this.characters.length;
            }
            CharacterBuffer.prototype.skipAtMostOneLeadingNewline = function () {
                if (this.characters[this.current] === '\n')
                    this.current++;
            };
            CharacterBuffer.prototype.skipLeadingWhitespace = function () {
                while (isWhitespace(this.characters[this.current])) {
                    if (++this.current == this.end)
                        return;
                }
            };
            CharacterBuffer.prototype.skipLeadingNonWhitespace = function () {
                while (!isWhitespace(this.characters[this.current])) {
                    if (++this.current == this.end)
                        return;
                }
            };
            CharacterBuffer.prototype.takeRemaining = function () {
                return this.characters.substring(this.current);
            };
            CharacterBuffer.prototype.takeLeadingWhitespace = function () {
                var start = this.current;
                this.skipLeadingWhitespace();
                if (start === this.current)
                    return "";
                return this.characters.substring(start, this.current - start);
            };
            Object.defineProperty(CharacterBuffer.prototype, 'length', {
                get: function () {
                    return this.end - this.current;
                }
            });
            function TreeBuilder() {
                this.tokenizer = null;
                this.errorHandler = null;
                this.scriptingEnabled = false;
                this.document = null;
                this.head = null;
                this.form = null;
                this.openElements = new ElementStack();
                this.activeFormattingElements = [];
                this.insertionMode = null;
                this.insertionModeName = "";
                this.originalInsertionMode = "";
                this.inQuirksMode = false; // TODO quirks mode
                this.compatMode = "no quirks";
                this.framesetOk = true;
                this.redirectAttachToFosterParent = false;
                this.selfClosingFlagAcknowledged = false;
                this.context = "";
                this.pendingTableCharacters = [];
                this.shouldSkipLeadingNewline = false;
                var tree = this;
                var modes = this.insertionModes = {};
                modes.base = {
                    end_tag_handlers: { "-default": 'endTagOther' },
                    start_tag_handlers: { "-default": 'startTagOther' },
                    processEOF: function () {
                        tree.generateImpliedEndTags();
                        if (tree.openElements.length > 2) {
                            tree.parseError('expected-closing-tag-but-got-eof');
                        }
                        else if (tree.openElements.length == 2 &&
                            tree.openElements.item(1).localName != 'body') {
                            tree.parseError('expected-closing-tag-but-got-eof');
                        }
                        else if (tree.context && tree.openElements.length > 1) {
                        }
                    },
                    processComment: function (data) {
                        tree.insertComment(data, tree.currentStackItem().node);
                    },
                    processDoctype: function (name, publicId, systemId, forceQuirks) {
                        tree.parseError('unexpected-doctype');
                    },
                    processStartTag: function (name, attributes, selfClosing) {
                        if (this[this.start_tag_handlers[name]]) {
                            this[this.start_tag_handlers[name]](name, attributes, selfClosing);
                        }
                        else if (this[this.start_tag_handlers["-default"]]) {
                            this[this.start_tag_handlers["-default"]](name, attributes, selfClosing);
                        }
                        else {
                            throw (new Error("No handler found for " + name));
                        }
                    },
                    processEndTag: function (name) {
                        if (this[this.end_tag_handlers[name]]) {
                            this[this.end_tag_handlers[name]](name);
                        }
                        else if (this[this.end_tag_handlers["-default"]]) {
                            this[this.end_tag_handlers["-default"]](name);
                        }
                        else {
                            throw (new Error("No handler found for " + name));
                        }
                    },
                    startTagHtml: function (name, attributes) {
                        modes.inBody.startTagHtml(name, attributes);
                    }
                };
                modes.initial = Object.create(modes.base);
                modes.initial.processEOF = function () {
                    tree.parseError("expected-doctype-but-got-eof");
                    this.anythingElse();
                    tree.insertionMode.processEOF();
                };
                modes.initial.processComment = function (data) {
                    tree.insertComment(data, tree.document);
                };
                modes.initial.processDoctype = function (name, publicId, systemId, forceQuirks) {
                    tree.insertDoctype(name || '', publicId || '', systemId || '');
                    if (forceQuirks || name != 'html' || (publicId != null && ([
                        "+//silmaril//dtd html pro v0r11 19970101//",
                        "-//advasoft ltd//dtd html 3.0 aswedit + extensions//",
                        "-//as//dtd html 3.0 aswedit + extensions//",
                        "-//ietf//dtd html 2.0 level 1//",
                        "-//ietf//dtd html 2.0 level 2//",
                        "-//ietf//dtd html 2.0 strict level 1//",
                        "-//ietf//dtd html 2.0 strict level 2//",
                        "-//ietf//dtd html 2.0 strict//",
                        "-//ietf//dtd html 2.0//",
                        "-//ietf//dtd html 2.1e//",
                        "-//ietf//dtd html 3.0//",
                        "-//ietf//dtd html 3.0//",
                        "-//ietf//dtd html 3.2 final//",
                        "-//ietf//dtd html 3.2//",
                        "-//ietf//dtd html 3//",
                        "-//ietf//dtd html level 0//",
                        "-//ietf//dtd html level 0//",
                        "-//ietf//dtd html level 1//",
                        "-//ietf//dtd html level 1//",
                        "-//ietf//dtd html level 2//",
                        "-//ietf//dtd html level 2//",
                        "-//ietf//dtd html level 3//",
                        "-//ietf//dtd html level 3//",
                        "-//ietf//dtd html strict level 0//",
                        "-//ietf//dtd html strict level 0//",
                        "-//ietf//dtd html strict level 1//",
                        "-//ietf//dtd html strict level 1//",
                        "-//ietf//dtd html strict level 2//",
                        "-//ietf//dtd html strict level 2//",
                        "-//ietf//dtd html strict level 3//",
                        "-//ietf//dtd html strict level 3//",
                        "-//ietf//dtd html strict//",
                        "-//ietf//dtd html strict//",
                        "-//ietf//dtd html strict//",
                        "-//ietf//dtd html//",
                        "-//ietf//dtd html//",
                        "-//ietf//dtd html//",
                        "-//metrius//dtd metrius presentational//",
                        "-//microsoft//dtd internet explorer 2.0 html strict//",
                        "-//microsoft//dtd internet explorer 2.0 html//",
                        "-//microsoft//dtd internet explorer 2.0 tables//",
                        "-//microsoft//dtd internet explorer 3.0 html strict//",
                        "-//microsoft//dtd internet explorer 3.0 html//",
                        "-//microsoft//dtd internet explorer 3.0 tables//",
                        "-//netscape comm. corp.//dtd html//",
                        "-//netscape comm. corp.//dtd strict html//",
                        "-//o'reilly and associates//dtd html 2.0//",
                        "-//o'reilly and associates//dtd html extended 1.0//",
                        "-//spyglass//dtd html 2.0 extended//",
                        "-//sq//dtd html 2.0 hotmetal + extensions//",
                        "-//sun microsystems corp.//dtd hotjava html//",
                        "-//sun microsystems corp.//dtd hotjava strict html//",
                        "-//w3c//dtd html 3 1995-03-24//",
                        "-//w3c//dtd html 3.2 draft//",
                        "-//w3c//dtd html 3.2 final//",
                        "-//w3c//dtd html 3.2//",
                        "-//w3c//dtd html 3.2s draft//",
                        "-//w3c//dtd html 4.0 frameset//",
                        "-//w3c//dtd html 4.0 transitional//",
                        "-//w3c//dtd html experimental 19960712//",
                        "-//w3c//dtd html experimental 970421//",
                        "-//w3c//dtd w3 html//",
                        "-//w3o//dtd w3 html 3.0//",
                        "-//webtechs//dtd mozilla html 2.0//",
                        "-//webtechs//dtd mozilla html//",
                        "html"
                    ].some(publicIdStartsWith)
                        || [
                            "-//w3o//dtd w3 html strict 3.0//en//",
                            "-/w3c/dtd html 4.0 transitional/en",
                            "html"
                        ].indexOf(publicId.toLowerCase()) > -1
                        || (systemId == null && [
                            "-//w3c//dtd html 4.01 transitional//",
                            "-//w3c//dtd html 4.01 frameset//"
                        ].some(publicIdStartsWith))))
                        || (systemId != null && (systemId.toLowerCase() == "http://www.ibm.com/data/dtd/v11/ibmxhtml1-transitional.dtd"))) {
                        tree.compatMode = "quirks";
                        tree.parseError("quirky-doctype");
                    }
                    else if (publicId != null && ([
                        "-//w3c//dtd xhtml 1.0 transitional//",
                        "-//w3c//dtd xhtml 1.0 frameset//"
                    ].some(publicIdStartsWith)
                        || (systemId != null && [
                            "-//w3c//dtd html 4.01 transitional//",
                            "-//w3c//dtd html 4.01 frameset//"
                        ].indexOf(publicId.toLowerCase()) > -1))) {
                        tree.compatMode = "limited quirks";
                        tree.parseError("almost-standards-doctype");
                    }
                    else {
                        if ((publicId == "-//W3C//DTD HTML 4.0//EN" && (systemId == null || systemId == "http://www.w3.org/TR/REC-html40/strict.dtd"))
                            || (publicId == "-//W3C//DTD HTML 4.01//EN" && (systemId == null || systemId == "http://www.w3.org/TR/html4/strict.dtd"))
                            || (publicId == "-//W3C//DTD XHTML 1.0 Strict//EN" && (systemId == "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd"))
                            || (publicId == "-//W3C//DTD XHTML 1.1//EN" && (systemId == "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd"))) {
                        }
                        else if (!((systemId == null || systemId == "about:legacy-compat") && publicId == null)) {
                            tree.parseError("unknown-doctype");
                        }
                    }
                    tree.setInsertionMode('beforeHTML');
                    function publicIdStartsWith(string) {
                        return publicId.toLowerCase().indexOf(string) === 0;
                    }
                };
                modes.initial.processCharacters = function (buffer) {
                    buffer.skipLeadingWhitespace();
                    if (!buffer.length)
                        return;
                    tree.parseError('expected-doctype-but-got-chars');
                    this.anythingElse();
                    tree.insertionMode.processCharacters(buffer);
                };
                modes.initial.processStartTag = function (name, attributes, selfClosing) {
                    tree.parseError('expected-doctype-but-got-start-tag', { name: name });
                    this.anythingElse();
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.initial.processEndTag = function (name) {
                    tree.parseError('expected-doctype-but-got-end-tag', { name: name });
                    this.anythingElse();
                    tree.insertionMode.processEndTag(name);
                };
                modes.initial.anythingElse = function () {
                    tree.compatMode = 'quirks';
                    tree.setInsertionMode('beforeHTML');
                };
                modes.beforeHTML = Object.create(modes.base);
                modes.beforeHTML.start_tag_handlers = {
                    html: 'startTagHtml',
                    '-default': 'startTagOther'
                };
                modes.beforeHTML.processEOF = function () {
                    this.anythingElse();
                    tree.insertionMode.processEOF();
                };
                modes.beforeHTML.processComment = function (data) {
                    tree.insertComment(data, tree.document);
                };
                modes.beforeHTML.processCharacters = function (buffer) {
                    buffer.skipLeadingWhitespace();
                    if (!buffer.length)
                        return;
                    this.anythingElse();
                    tree.insertionMode.processCharacters(buffer);
                };
                modes.beforeHTML.startTagHtml = function (name, attributes, selfClosing) {
                    tree.insertHtmlElement(attributes);
                    tree.setInsertionMode('beforeHead');
                };
                modes.beforeHTML.startTagOther = function (name, attributes, selfClosing) {
                    this.anythingElse();
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.beforeHTML.processEndTag = function (name) {
                    this.anythingElse();
                    tree.insertionMode.processEndTag(name);
                };
                modes.beforeHTML.anythingElse = function () {
                    tree.insertHtmlElement();
                    tree.setInsertionMode('beforeHead');
                };
                modes.afterAfterBody = Object.create(modes.base);
                modes.afterAfterBody.start_tag_handlers = {
                    html: 'startTagHtml',
                    '-default': 'startTagOther'
                };
                modes.afterAfterBody.processComment = function (data) {
                    tree.insertComment(data, tree.document);
                };
                modes.afterAfterBody.processDoctype = function (data) {
                    modes.inBody.processDoctype(data);
                };
                modes.afterAfterBody.startTagHtml = function (data, attributes) {
                    modes.inBody.startTagHtml(data, attributes);
                };
                modes.afterAfterBody.startTagOther = function (name, attributes, selfClosing) {
                    tree.parseError('unexpected-start-tag', { name: name });
                    tree.setInsertionMode('inBody');
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.afterAfterBody.endTagOther = function (name) {
                    tree.parseError('unexpected-end-tag', { name: name });
                    tree.setInsertionMode('inBody');
                    tree.insertionMode.processEndTag(name);
                };
                modes.afterAfterBody.processCharacters = function (data) {
                    if (!isAllWhitespace(data.characters)) {
                        tree.parseError('unexpected-char-after-body');
                        tree.setInsertionMode('inBody');
                        return tree.insertionMode.processCharacters(data);
                    }
                    modes.inBody.processCharacters(data);
                };
                modes.afterBody = Object.create(modes.base);
                modes.afterBody.end_tag_handlers = {
                    html: 'endTagHtml',
                    '-default': 'endTagOther'
                };
                modes.afterBody.processComment = function (data) {
                    tree.insertComment(data, tree.openElements.rootNode);
                };
                modes.afterBody.processCharacters = function (data) {
                    if (!isAllWhitespace(data.characters)) {
                        tree.parseError('unexpected-char-after-body');
                        tree.setInsertionMode('inBody');
                        return tree.insertionMode.processCharacters(data);
                    }
                    modes.inBody.processCharacters(data);
                };
                modes.afterBody.processStartTag = function (name, attributes, selfClosing) {
                    tree.parseError('unexpected-start-tag-after-body', { name: name });
                    tree.setInsertionMode('inBody');
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.afterBody.endTagHtml = function (name) {
                    if (tree.context) {
                        tree.parseError('end-html-in-innerhtml');
                    }
                    else {
                        tree.setInsertionMode('afterAfterBody');
                    }
                };
                modes.afterBody.endTagOther = function (name) {
                    tree.parseError('unexpected-end-tag-after-body', { name: name });
                    tree.setInsertionMode('inBody');
                    tree.insertionMode.processEndTag(name);
                };
                modes.afterFrameset = Object.create(modes.base);
                modes.afterFrameset.start_tag_handlers = {
                    html: 'startTagHtml',
                    noframes: 'startTagNoframes',
                    '-default': 'startTagOther'
                };
                modes.afterFrameset.end_tag_handlers = {
                    html: 'endTagHtml',
                    '-default': 'endTagOther'
                };
                modes.afterFrameset.processCharacters = function (buffer) {
                    var characters = buffer.takeRemaining();
                    var whitespace = "";
                    for (var i = 0; i < characters.length; i++) {
                        var ch = characters[i];
                        if (isWhitespace(ch))
                            whitespace += ch;
                    }
                    if (whitespace) {
                        tree.insertText(whitespace);
                    }
                    if (whitespace.length < characters.length)
                        tree.parseError('expected-eof-but-got-char');
                };
                modes.afterFrameset.startTagNoframes = function (name, attributes) {
                    modes.inHead.processStartTag(name, attributes);
                };
                modes.afterFrameset.startTagOther = function (name, attributes) {
                    tree.parseError("unexpected-start-tag-after-frameset", { name: name });
                };
                modes.afterFrameset.endTagHtml = function (name) {
                    tree.setInsertionMode('afterAfterFrameset');
                };
                modes.afterFrameset.endTagOther = function (name) {
                    tree.parseError("unexpected-end-tag-after-frameset", { name: name });
                };
                modes.beforeHead = Object.create(modes.base);
                modes.beforeHead.start_tag_handlers = {
                    html: 'startTagHtml',
                    head: 'startTagHead',
                    '-default': 'startTagOther'
                };
                modes.beforeHead.end_tag_handlers = {
                    html: 'endTagImplyHead',
                    head: 'endTagImplyHead',
                    body: 'endTagImplyHead',
                    br: 'endTagImplyHead',
                    '-default': 'endTagOther'
                };
                modes.beforeHead.processEOF = function () {
                    this.startTagHead('head', []);
                    tree.insertionMode.processEOF();
                };
                modes.beforeHead.processCharacters = function (buffer) {
                    buffer.skipLeadingWhitespace();
                    if (!buffer.length)
                        return;
                    this.startTagHead('head', []);
                    tree.insertionMode.processCharacters(buffer);
                };
                modes.beforeHead.startTagHead = function (name, attributes) {
                    tree.insertHeadElement(attributes);
                    tree.setInsertionMode('inHead');
                };
                modes.beforeHead.startTagOther = function (name, attributes, selfClosing) {
                    this.startTagHead('head', []);
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.beforeHead.endTagImplyHead = function (name) {
                    this.startTagHead('head', []);
                    tree.insertionMode.processEndTag(name);
                };
                modes.beforeHead.endTagOther = function (name) {
                    tree.parseError('end-tag-after-implied-root', { name: name });
                };
                modes.inHead = Object.create(modes.base);
                modes.inHead.start_tag_handlers = {
                    html: 'startTagHtml',
                    head: 'startTagHead',
                    title: 'startTagTitle',
                    script: 'startTagScript',
                    style: 'startTagNoFramesStyle',
                    noscript: 'startTagNoScript',
                    noframes: 'startTagNoFramesStyle',
                    base: 'startTagBaseBasefontBgsoundLink',
                    basefont: 'startTagBaseBasefontBgsoundLink',
                    bgsound: 'startTagBaseBasefontBgsoundLink',
                    link: 'startTagBaseBasefontBgsoundLink',
                    meta: 'startTagMeta',
                    "-default": 'startTagOther'
                };
                modes.inHead.end_tag_handlers = {
                    head: 'endTagHead',
                    html: 'endTagHtmlBodyBr',
                    body: 'endTagHtmlBodyBr',
                    br: 'endTagHtmlBodyBr',
                    "-default": 'endTagOther'
                };
                modes.inHead.processEOF = function () {
                    var name = tree.currentStackItem().localName;
                    if (['title', 'style', 'script'].indexOf(name) != -1) {
                        tree.parseError("expected-named-closing-tag-but-got-eof", { name: name });
                        tree.popElement();
                    }
                    this.anythingElse();
                    tree.insertionMode.processEOF();
                };
                modes.inHead.processCharacters = function (buffer) {
                    var leadingWhitespace = buffer.takeLeadingWhitespace();
                    if (leadingWhitespace)
                        tree.insertText(leadingWhitespace);
                    if (!buffer.length)
                        return;
                    this.anythingElse();
                    tree.insertionMode.processCharacters(buffer);
                };
                modes.inHead.startTagHtml = function (name, attributes) {
                    modes.inBody.processStartTag(name, attributes);
                };
                modes.inHead.startTagHead = function (name, attributes) {
                    tree.parseError('two-heads-are-not-better-than-one');
                };
                modes.inHead.startTagTitle = function (name, attributes) {
                    tree.processGenericRCDATAStartTag(name, attributes);
                };
                modes.inHead.startTagNoScript = function (name, attributes) {
                    if (tree.scriptingEnabled)
                        return tree.processGenericRawTextStartTag(name, attributes);
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inHeadNoscript');
                };
                modes.inHead.startTagNoFramesStyle = function (name, attributes) {
                    tree.processGenericRawTextStartTag(name, attributes);
                };
                modes.inHead.startTagScript = function (name, attributes) {
                    tree.insertElement(name, attributes);
                    tree.tokenizer.setState(Tokenizer.SCRIPT_DATA);
                    tree.originalInsertionMode = tree.insertionModeName;
                    tree.setInsertionMode('text');
                };
                modes.inHead.startTagBaseBasefontBgsoundLink = function (name, attributes) {
                    tree.insertSelfClosingElement(name, attributes);
                };
                modes.inHead.startTagMeta = function (name, attributes) {
                    tree.insertSelfClosingElement(name, attributes);
                };
                modes.inHead.startTagOther = function (name, attributes, selfClosing) {
                    this.anythingElse();
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.inHead.endTagHead = function (name) {
                    if (tree.openElements.item(tree.openElements.length - 1).localName == 'head') {
                        tree.openElements.pop();
                    }
                    else {
                        tree.parseError('unexpected-end-tag', { name: 'head' });
                    }
                    tree.setInsertionMode('afterHead');
                };
                modes.inHead.endTagHtmlBodyBr = function (name) {
                    this.anythingElse();
                    tree.insertionMode.processEndTag(name);
                };
                modes.inHead.endTagOther = function (name) {
                    tree.parseError('unexpected-end-tag', { name: name });
                };
                modes.inHead.anythingElse = function () {
                    this.endTagHead('head');
                };
                modes.afterHead = Object.create(modes.base);
                modes.afterHead.start_tag_handlers = {
                    html: 'startTagHtml',
                    head: 'startTagHead',
                    body: 'startTagBody',
                    frameset: 'startTagFrameset',
                    base: 'startTagFromHead',
                    link: 'startTagFromHead',
                    meta: 'startTagFromHead',
                    script: 'startTagFromHead',
                    style: 'startTagFromHead',
                    title: 'startTagFromHead',
                    "-default": 'startTagOther'
                };
                modes.afterHead.end_tag_handlers = {
                    body: 'endTagBodyHtmlBr',
                    html: 'endTagBodyHtmlBr',
                    br: 'endTagBodyHtmlBr',
                    "-default": 'endTagOther'
                };
                modes.afterHead.processEOF = function () {
                    this.anythingElse();
                    tree.insertionMode.processEOF();
                };
                modes.afterHead.processCharacters = function (buffer) {
                    var leadingWhitespace = buffer.takeLeadingWhitespace();
                    if (leadingWhitespace)
                        tree.insertText(leadingWhitespace);
                    if (!buffer.length)
                        return;
                    this.anythingElse();
                    tree.insertionMode.processCharacters(buffer);
                };
                modes.afterHead.startTagHtml = function (name, attributes) {
                    modes.inBody.processStartTag(name, attributes);
                };
                modes.afterHead.startTagBody = function (name, attributes) {
                    tree.framesetOk = false;
                    tree.insertBodyElement(attributes);
                    tree.setInsertionMode('inBody');
                };
                modes.afterHead.startTagFrameset = function (name, attributes) {
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inFrameset');
                };
                modes.afterHead.startTagFromHead = function (name, attributes, selfClosing) {
                    tree.parseError("unexpected-start-tag-out-of-my-head", { name: name });
                    tree.openElements.push(tree.head);
                    modes.inHead.processStartTag(name, attributes, selfClosing);
                    tree.openElements.remove(tree.head);
                };
                modes.afterHead.startTagHead = function (name, attributes, selfClosing) {
                    tree.parseError('unexpected-start-tag', { name: name });
                };
                modes.afterHead.startTagOther = function (name, attributes, selfClosing) {
                    this.anythingElse();
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.afterHead.endTagBodyHtmlBr = function (name) {
                    this.anythingElse();
                    tree.insertionMode.processEndTag(name);
                };
                modes.afterHead.endTagOther = function (name) {
                    tree.parseError('unexpected-end-tag', { name: name });
                };
                modes.afterHead.anythingElse = function () {
                    tree.insertBodyElement([]);
                    tree.setInsertionMode('inBody');
                    tree.framesetOk = true;
                };
                modes.inBody = Object.create(modes.base);
                modes.inBody.start_tag_handlers = {
                    html: 'startTagHtml',
                    head: 'startTagMisplaced',
                    base: 'startTagProcessInHead',
                    basefont: 'startTagProcessInHead',
                    bgsound: 'startTagProcessInHead',
                    link: 'startTagProcessInHead',
                    meta: 'startTagProcessInHead',
                    noframes: 'startTagProcessInHead',
                    script: 'startTagProcessInHead',
                    style: 'startTagProcessInHead',
                    title: 'startTagProcessInHead',
                    body: 'startTagBody',
                    form: 'startTagForm',
                    plaintext: 'startTagPlaintext',
                    a: 'startTagA',
                    button: 'startTagButton',
                    xmp: 'startTagXmp',
                    table: 'startTagTable',
                    hr: 'startTagHr',
                    image: 'startTagImage',
                    input: 'startTagInput',
                    textarea: 'startTagTextarea',
                    select: 'startTagSelect',
                    isindex: 'startTagIsindex',
                    applet: 'startTagAppletMarqueeObject',
                    marquee: 'startTagAppletMarqueeObject',
                    object: 'startTagAppletMarqueeObject',
                    li: 'startTagListItem',
                    dd: 'startTagListItem',
                    dt: 'startTagListItem',
                    address: 'startTagCloseP',
                    article: 'startTagCloseP',
                    aside: 'startTagCloseP',
                    blockquote: 'startTagCloseP',
                    center: 'startTagCloseP',
                    details: 'startTagCloseP',
                    dir: 'startTagCloseP',
                    div: 'startTagCloseP',
                    dl: 'startTagCloseP',
                    fieldset: 'startTagCloseP',
                    figcaption: 'startTagCloseP',
                    figure: 'startTagCloseP',
                    footer: 'startTagCloseP',
                    header: 'startTagCloseP',
                    hgroup: 'startTagCloseP',
                    main: 'startTagCloseP',
                    menu: 'startTagCloseP',
                    nav: 'startTagCloseP',
                    ol: 'startTagCloseP',
                    p: 'startTagCloseP',
                    section: 'startTagCloseP',
                    summary: 'startTagCloseP',
                    ul: 'startTagCloseP',
                    listing: 'startTagPreListing',
                    pre: 'startTagPreListing',
                    b: 'startTagFormatting',
                    big: 'startTagFormatting',
                    code: 'startTagFormatting',
                    em: 'startTagFormatting',
                    font: 'startTagFormatting',
                    i: 'startTagFormatting',
                    s: 'startTagFormatting',
                    small: 'startTagFormatting',
                    strike: 'startTagFormatting',
                    strong: 'startTagFormatting',
                    tt: 'startTagFormatting',
                    u: 'startTagFormatting',
                    nobr: 'startTagNobr',
                    area: 'startTagVoidFormatting',
                    br: 'startTagVoidFormatting',
                    embed: 'startTagVoidFormatting',
                    img: 'startTagVoidFormatting',
                    keygen: 'startTagVoidFormatting',
                    wbr: 'startTagVoidFormatting',
                    param: 'startTagParamSourceTrack',
                    source: 'startTagParamSourceTrack',
                    track: 'startTagParamSourceTrack',
                    iframe: 'startTagIFrame',
                    noembed: 'startTagRawText',
                    noscript: 'startTagRawText',
                    h1: 'startTagHeading',
                    h2: 'startTagHeading',
                    h3: 'startTagHeading',
                    h4: 'startTagHeading',
                    h5: 'startTagHeading',
                    h6: 'startTagHeading',
                    caption: 'startTagMisplaced',
                    col: 'startTagMisplaced',
                    colgroup: 'startTagMisplaced',
                    frame: 'startTagMisplaced',
                    frameset: 'startTagFrameset',
                    tbody: 'startTagMisplaced',
                    td: 'startTagMisplaced',
                    tfoot: 'startTagMisplaced',
                    th: 'startTagMisplaced',
                    thead: 'startTagMisplaced',
                    tr: 'startTagMisplaced',
                    option: 'startTagOptionOptgroup',
                    optgroup: 'startTagOptionOptgroup',
                    math: 'startTagMath',
                    svg: 'startTagSVG',
                    rt: 'startTagRpRt',
                    rp: 'startTagRpRt',
                    "-default": 'startTagOther'
                };
                modes.inBody.end_tag_handlers = {
                    p: 'endTagP',
                    body: 'endTagBody',
                    html: 'endTagHtml',
                    address: 'endTagBlock',
                    article: 'endTagBlock',
                    aside: 'endTagBlock',
                    blockquote: 'endTagBlock',
                    button: 'endTagBlock',
                    center: 'endTagBlock',
                    details: 'endTagBlock',
                    dir: 'endTagBlock',
                    div: 'endTagBlock',
                    dl: 'endTagBlock',
                    fieldset: 'endTagBlock',
                    figcaption: 'endTagBlock',
                    figure: 'endTagBlock',
                    footer: 'endTagBlock',
                    header: 'endTagBlock',
                    hgroup: 'endTagBlock',
                    listing: 'endTagBlock',
                    main: 'endTagBlock',
                    menu: 'endTagBlock',
                    nav: 'endTagBlock',
                    ol: 'endTagBlock',
                    pre: 'endTagBlock',
                    section: 'endTagBlock',
                    summary: 'endTagBlock',
                    ul: 'endTagBlock',
                    form: 'endTagForm',
                    applet: 'endTagAppletMarqueeObject',
                    marquee: 'endTagAppletMarqueeObject',
                    object: 'endTagAppletMarqueeObject',
                    dd: 'endTagListItem',
                    dt: 'endTagListItem',
                    li: 'endTagListItem',
                    h1: 'endTagHeading',
                    h2: 'endTagHeading',
                    h3: 'endTagHeading',
                    h4: 'endTagHeading',
                    h5: 'endTagHeading',
                    h6: 'endTagHeading',
                    a: 'endTagFormatting',
                    b: 'endTagFormatting',
                    big: 'endTagFormatting',
                    code: 'endTagFormatting',
                    em: 'endTagFormatting',
                    font: 'endTagFormatting',
                    i: 'endTagFormatting',
                    nobr: 'endTagFormatting',
                    s: 'endTagFormatting',
                    small: 'endTagFormatting',
                    strike: 'endTagFormatting',
                    strong: 'endTagFormatting',
                    tt: 'endTagFormatting',
                    u: 'endTagFormatting',
                    br: 'endTagBr',
                    "-default": 'endTagOther'
                };
                modes.inBody.processCharacters = function (buffer) {
                    if (tree.shouldSkipLeadingNewline) {
                        tree.shouldSkipLeadingNewline = false;
                        buffer.skipAtMostOneLeadingNewline();
                    }
                    tree.reconstructActiveFormattingElements();
                    var characters = buffer.takeRemaining();
                    characters = characters.replace(/\u0000/g, function (match, index) {
                        tree.parseError("invalid-codepoint");
                        return '';
                    });
                    if (!characters)
                        return;
                    tree.insertText(characters);
                    if (tree.framesetOk && !isAllWhitespaceOrReplacementCharacters(characters))
                        tree.framesetOk = false;
                };
                modes.inBody.startTagHtml = function (name, attributes) {
                    tree.parseError('non-html-root');
                    tree.addAttributesToElement(tree.openElements.rootNode, attributes);
                };
                modes.inBody.startTagProcessInHead = function (name, attributes) {
                    modes.inHead.processStartTag(name, attributes);
                };
                modes.inBody.startTagBody = function (name, attributes) {
                    tree.parseError('unexpected-start-tag', { name: 'body' });
                    if (tree.openElements.length == 1 ||
                        tree.openElements.item(1).localName != 'body') {
                        assert.ok(tree.context);
                    }
                    else {
                        tree.framesetOk = false;
                        tree.addAttributesToElement(tree.openElements.bodyElement, attributes);
                    }
                };
                modes.inBody.startTagFrameset = function (name, attributes) {
                    tree.parseError('unexpected-start-tag', { name: 'frameset' });
                    if (tree.openElements.length == 1 ||
                        tree.openElements.item(1).localName != 'body') {
                        assert.ok(tree.context);
                    }
                    else if (tree.framesetOk) {
                        tree.detachFromParent(tree.openElements.bodyElement);
                        while (tree.openElements.length > 1)
                            tree.openElements.pop();
                        tree.insertElement(name, attributes);
                        tree.setInsertionMode('inFrameset');
                    }
                };
                modes.inBody.startTagCloseP = function (name, attributes) {
                    if (tree.openElements.inButtonScope('p'))
                        this.endTagP('p');
                    tree.insertElement(name, attributes);
                };
                modes.inBody.startTagPreListing = function (name, attributes) {
                    if (tree.openElements.inButtonScope('p'))
                        this.endTagP('p');
                    tree.insertElement(name, attributes);
                    tree.framesetOk = false;
                    tree.shouldSkipLeadingNewline = true;
                };
                modes.inBody.startTagForm = function (name, attributes) {
                    if (tree.form) {
                        tree.parseError('unexpected-start-tag', { name: name });
                    }
                    else {
                        if (tree.openElements.inButtonScope('p'))
                            this.endTagP('p');
                        tree.insertElement(name, attributes);
                        tree.form = tree.currentStackItem();
                    }
                };
                modes.inBody.startTagRpRt = function (name, attributes) {
                    if (tree.openElements.inScope('ruby')) {
                        tree.generateImpliedEndTags();
                        if (tree.currentStackItem().localName != 'ruby') {
                            tree.parseError('unexpected-start-tag', { name: name });
                        }
                    }
                    tree.insertElement(name, attributes);
                };
                modes.inBody.startTagListItem = function (name, attributes) {
                    var stopNames = { li: ['li'], dd: ['dd', 'dt'], dt: ['dd', 'dt'] };
                    var stopName = stopNames[name];
                    var els = tree.openElements;
                    for (var i = els.length - 1; i >= 0; i--) {
                        var node = els.item(i);
                        if (stopName.indexOf(node.localName) != -1) {
                            tree.insertionMode.processEndTag(node.localName);
                            break;
                        }
                        if (node.isSpecial() && node.localName !== 'p' && node.localName !== 'address' && node.localName !== 'div')
                            break;
                    }
                    if (tree.openElements.inButtonScope('p'))
                        this.endTagP('p');
                    tree.insertElement(name, attributes);
                    tree.framesetOk = false;
                };
                modes.inBody.startTagPlaintext = function (name, attributes) {
                    if (tree.openElements.inButtonScope('p'))
                        this.endTagP('p');
                    tree.insertElement(name, attributes);
                    tree.tokenizer.setState(Tokenizer.PLAINTEXT);
                };
                modes.inBody.startTagHeading = function (name, attributes) {
                    if (tree.openElements.inButtonScope('p'))
                        this.endTagP('p');
                    if (tree.currentStackItem().isNumberedHeader()) {
                        tree.parseError('unexpected-start-tag', { name: name });
                        tree.popElement();
                    }
                    tree.insertElement(name, attributes);
                };
                modes.inBody.startTagA = function (name, attributes) {
                    var activeA = tree.elementInActiveFormattingElements('a');
                    if (activeA) {
                        tree.parseError("unexpected-start-tag-implies-end-tag", { startName: "a", endName: "a" });
                        tree.adoptionAgencyEndTag('a');
                        if (tree.openElements.contains(activeA))
                            tree.openElements.remove(activeA);
                        tree.removeElementFromActiveFormattingElements(activeA);
                    }
                    tree.reconstructActiveFormattingElements();
                    tree.insertFormattingElement(name, attributes);
                };
                modes.inBody.startTagFormatting = function (name, attributes) {
                    tree.reconstructActiveFormattingElements();
                    tree.insertFormattingElement(name, attributes);
                };
                modes.inBody.startTagNobr = function (name, attributes) {
                    tree.reconstructActiveFormattingElements();
                    if (tree.openElements.inScope('nobr')) {
                        tree.parseError("unexpected-start-tag-implies-end-tag", { startName: 'nobr', endName: 'nobr' });
                        this.processEndTag('nobr');
                        tree.reconstructActiveFormattingElements();
                    }
                    tree.insertFormattingElement(name, attributes);
                };
                modes.inBody.startTagButton = function (name, attributes) {
                    if (tree.openElements.inScope('button')) {
                        tree.parseError('unexpected-start-tag-implies-end-tag', { startName: 'button', endName: 'button' });
                        this.processEndTag('button');
                        tree.insertionMode.processStartTag(name, attributes);
                    }
                    else {
                        tree.framesetOk = false;
                        tree.reconstructActiveFormattingElements();
                        tree.insertElement(name, attributes);
                    }
                };
                modes.inBody.startTagAppletMarqueeObject = function (name, attributes) {
                    tree.reconstructActiveFormattingElements();
                    tree.insertElement(name, attributes);
                    tree.activeFormattingElements.push(Marker);
                    tree.framesetOk = false;
                };
                modes.inBody.endTagAppletMarqueeObject = function (name) {
                    if (!tree.openElements.inScope(name)) {
                        tree.parseError("unexpected-end-tag", { name: name });
                    }
                    else {
                        tree.generateImpliedEndTags();
                        if (tree.currentStackItem().localName != name) {
                            tree.parseError('end-tag-too-early', { name: name });
                        }
                        tree.openElements.popUntilPopped(name);
                        tree.clearActiveFormattingElements();
                    }
                };
                modes.inBody.startTagXmp = function (name, attributes) {
                    if (tree.openElements.inButtonScope('p'))
                        this.processEndTag('p');
                    tree.reconstructActiveFormattingElements();
                    tree.processGenericRawTextStartTag(name, attributes);
                    tree.framesetOk = false;
                };
                modes.inBody.startTagTable = function (name, attributes) {
                    if (tree.compatMode !== "quirks")
                        if (tree.openElements.inButtonScope('p'))
                            this.processEndTag('p');
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inTable');
                    tree.framesetOk = false;
                };
                modes.inBody.startTagVoidFormatting = function (name, attributes) {
                    tree.reconstructActiveFormattingElements();
                    tree.insertSelfClosingElement(name, attributes);
                    tree.framesetOk = false;
                };
                modes.inBody.startTagParamSourceTrack = function (name, attributes) {
                    tree.insertSelfClosingElement(name, attributes);
                };
                modes.inBody.startTagHr = function (name, attributes) {
                    if (tree.openElements.inButtonScope('p'))
                        this.endTagP('p');
                    tree.insertSelfClosingElement(name, attributes);
                    tree.framesetOk = false;
                };
                modes.inBody.startTagImage = function (name, attributes) {
                    tree.parseError('unexpected-start-tag-treated-as', { originalName: 'image', newName: 'img' });
                    this.processStartTag('img', attributes);
                };
                modes.inBody.startTagInput = function (name, attributes) {
                    var currentFramesetOk = tree.framesetOk;
                    this.startTagVoidFormatting(name, attributes);
                    for (var key in attributes) {
                        if (attributes[key].nodeName == 'type') {
                            if (attributes[key].nodeValue.toLowerCase() == 'hidden')
                                tree.framesetOk = currentFramesetOk;
                            break;
                        }
                    }
                };
                modes.inBody.startTagIsindex = function (name, attributes) {
                    tree.parseError('deprecated-tag', { name: 'isindex' });
                    tree.selfClosingFlagAcknowledged = true;
                    if (tree.form)
                        return;
                    var formAttributes = [];
                    var inputAttributes = [];
                    var prompt = "This is a searchable index. Enter search keywords: ";
                    for (var key in attributes) {
                        switch (attributes[key].nodeName) {
                            case 'action':
                                formAttributes.push({ nodeName: 'action',
                                    nodeValue: attributes[key].nodeValue });
                                break;
                            case 'prompt':
                                prompt = attributes[key].nodeValue;
                                break;
                            case 'name':
                                break;
                            default:
                                inputAttributes.push({ nodeName: attributes[key].nodeName,
                                    nodeValue: attributes[key].nodeValue });
                        }
                    }
                    inputAttributes.push({ nodeName: 'name', nodeValue: 'isindex' });
                    this.processStartTag('form', formAttributes);
                    this.processStartTag('hr');
                    this.processStartTag('label');
                    this.processCharacters(new CharacterBuffer(prompt));
                    this.processStartTag('input', inputAttributes);
                    this.processEndTag('label');
                    this.processStartTag('hr');
                    this.processEndTag('form');
                };
                modes.inBody.startTagTextarea = function (name, attributes) {
                    tree.insertElement(name, attributes);
                    tree.tokenizer.setState(Tokenizer.RCDATA);
                    tree.originalInsertionMode = tree.insertionModeName;
                    tree.shouldSkipLeadingNewline = true;
                    tree.framesetOk = false;
                    tree.setInsertionMode('text');
                };
                modes.inBody.startTagIFrame = function (name, attributes) {
                    tree.framesetOk = false;
                    this.startTagRawText(name, attributes);
                };
                modes.inBody.startTagRawText = function (name, attributes) {
                    tree.processGenericRawTextStartTag(name, attributes);
                };
                modes.inBody.startTagSelect = function (name, attributes) {
                    tree.reconstructActiveFormattingElements();
                    tree.insertElement(name, attributes);
                    tree.framesetOk = false;
                    var insertionModeName = tree.insertionModeName;
                    if (insertionModeName == 'inTable' ||
                        insertionModeName == 'inCaption' ||
                        insertionModeName == 'inColumnGroup' ||
                        insertionModeName == 'inTableBody' ||
                        insertionModeName == 'inRow' ||
                        insertionModeName == 'inCell') {
                        tree.setInsertionMode('inSelectInTable');
                    }
                    else {
                        tree.setInsertionMode('inSelect');
                    }
                };
                modes.inBody.startTagMisplaced = function (name, attributes) {
                    tree.parseError('unexpected-start-tag-ignored', { name: name });
                };
                modes.inBody.endTagMisplaced = function (name) {
                    tree.parseError("unexpected-end-tag", { name: name });
                };
                modes.inBody.endTagBr = function (name) {
                    tree.parseError("unexpected-end-tag-treated-as", { originalName: "br", newName: "br element" });
                    tree.reconstructActiveFormattingElements();
                    tree.insertElement(name, []);
                    tree.popElement();
                };
                modes.inBody.startTagOptionOptgroup = function (name, attributes) {
                    if (tree.currentStackItem().localName == 'option')
                        tree.popElement();
                    tree.reconstructActiveFormattingElements();
                    tree.insertElement(name, attributes);
                };
                modes.inBody.startTagOther = function (name, attributes) {
                    tree.reconstructActiveFormattingElements();
                    tree.insertElement(name, attributes);
                };
                modes.inBody.endTagOther = function (name) {
                    var node;
                    for (var i = tree.openElements.length - 1; i > 0; i--) {
                        node = tree.openElements.item(i);
                        if (node.localName == name) {
                            tree.generateImpliedEndTags(name);
                            if (tree.currentStackItem().localName != name)
                                tree.parseError('unexpected-end-tag', { name: name });
                            tree.openElements.remove_openElements_until(function (x) { return x === node; });
                            break;
                        }
                        if (node.isSpecial()) {
                            tree.parseError('unexpected-end-tag', { name: name });
                            break;
                        }
                    }
                };
                modes.inBody.startTagMath = function (name, attributes, selfClosing) {
                    tree.reconstructActiveFormattingElements();
                    attributes = tree.adjustMathMLAttributes(attributes);
                    attributes = tree.adjustForeignAttributes(attributes);
                    tree.insertForeignElement(name, attributes, "http://www.w3.org/1998/Math/MathML", selfClosing);
                };
                modes.inBody.startTagSVG = function (name, attributes, selfClosing) {
                    tree.reconstructActiveFormattingElements();
                    attributes = tree.adjustSVGAttributes(attributes);
                    attributes = tree.adjustForeignAttributes(attributes);
                    tree.insertForeignElement(name, attributes, "http://www.w3.org/2000/svg", selfClosing);
                };
                modes.inBody.endTagP = function (name) {
                    if (!tree.openElements.inButtonScope('p')) {
                        tree.parseError('unexpected-end-tag', { name: 'p' });
                        this.startTagCloseP('p', []);
                        this.endTagP('p');
                    }
                    else {
                        tree.generateImpliedEndTags('p');
                        if (tree.currentStackItem().localName != 'p')
                            tree.parseError('unexpected-implied-end-tag', { name: 'p' });
                        tree.openElements.popUntilPopped(name);
                    }
                };
                modes.inBody.endTagBody = function (name) {
                    if (!tree.openElements.inScope('body')) {
                        tree.parseError('unexpected-end-tag', { name: name });
                        return;
                    }
                    if (tree.currentStackItem().localName != 'body') {
                        tree.parseError('expected-one-end-tag-but-got-another', {
                            expectedName: tree.currentStackItem().localName,
                            gotName: name
                        });
                    }
                    tree.setInsertionMode('afterBody');
                };
                modes.inBody.endTagHtml = function (name) {
                    if (!tree.openElements.inScope('body')) {
                        tree.parseError('unexpected-end-tag', { name: name });
                        return;
                    }
                    if (tree.currentStackItem().localName != 'body') {
                        tree.parseError('expected-one-end-tag-but-got-another', {
                            expectedName: tree.currentStackItem().localName,
                            gotName: name
                        });
                    }
                    tree.setInsertionMode('afterBody');
                    tree.insertionMode.processEndTag(name);
                };
                modes.inBody.endTagBlock = function (name) {
                    if (!tree.openElements.inScope(name)) {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                    else {
                        tree.generateImpliedEndTags();
                        if (tree.currentStackItem().localName != name) {
                            tree.parseError('end-tag-too-early', { name: name });
                        }
                        tree.openElements.popUntilPopped(name);
                    }
                };
                modes.inBody.endTagForm = function (name) {
                    var node = tree.form;
                    tree.form = null;
                    if (!node || !tree.openElements.inScope(name)) {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                    else {
                        tree.generateImpliedEndTags();
                        if (tree.currentStackItem() != node) {
                            tree.parseError('end-tag-too-early-ignored', { name: 'form' });
                        }
                        tree.openElements.remove(node);
                    }
                };
                modes.inBody.endTagListItem = function (name) {
                    if (!tree.openElements.inListItemScope(name)) {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                    else {
                        tree.generateImpliedEndTags(name);
                        if (tree.currentStackItem().localName != name)
                            tree.parseError('end-tag-too-early', { name: name });
                        tree.openElements.popUntilPopped(name);
                    }
                };
                modes.inBody.endTagHeading = function (name) {
                    if (!tree.openElements.hasNumberedHeaderElementInScope()) {
                        tree.parseError('unexpected-end-tag', { name: name });
                        return;
                    }
                    tree.generateImpliedEndTags();
                    if (tree.currentStackItem().localName != name)
                        tree.parseError('end-tag-too-early', { name: name });
                    tree.openElements.remove_openElements_until(function (e) {
                        return e.isNumberedHeader();
                    });
                };
                modes.inBody.endTagFormatting = function (name, attributes) {
                    if (!tree.adoptionAgencyEndTag(name))
                        this.endTagOther(name, attributes);
                };
                modes.inCaption = Object.create(modes.base);
                modes.inCaption.start_tag_handlers = {
                    html: 'startTagHtml',
                    caption: 'startTagTableElement',
                    col: 'startTagTableElement',
                    colgroup: 'startTagTableElement',
                    tbody: 'startTagTableElement',
                    td: 'startTagTableElement',
                    tfoot: 'startTagTableElement',
                    thead: 'startTagTableElement',
                    tr: 'startTagTableElement',
                    '-default': 'startTagOther'
                };
                modes.inCaption.end_tag_handlers = {
                    caption: 'endTagCaption',
                    table: 'endTagTable',
                    body: 'endTagIgnore',
                    col: 'endTagIgnore',
                    colgroup: 'endTagIgnore',
                    html: 'endTagIgnore',
                    tbody: 'endTagIgnore',
                    td: 'endTagIgnore',
                    tfood: 'endTagIgnore',
                    thead: 'endTagIgnore',
                    tr: 'endTagIgnore',
                    '-default': 'endTagOther'
                };
                modes.inCaption.processCharacters = function (data) {
                    modes.inBody.processCharacters(data);
                };
                modes.inCaption.startTagTableElement = function (name, attributes) {
                    tree.parseError('unexpected-end-tag', { name: name });
                    var ignoreEndTag = !tree.openElements.inTableScope('caption');
                    tree.insertionMode.processEndTag('caption');
                    if (!ignoreEndTag)
                        tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inCaption.startTagOther = function (name, attributes, selfClosing) {
                    modes.inBody.processStartTag(name, attributes, selfClosing);
                };
                modes.inCaption.endTagCaption = function (name) {
                    if (!tree.openElements.inTableScope('caption')) {
                        assert.ok(tree.context);
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                    else {
                        tree.generateImpliedEndTags();
                        if (tree.currentStackItem().localName != 'caption') {
                            tree.parseError('expected-one-end-tag-but-got-another', {
                                gotName: "caption",
                                expectedName: tree.currentStackItem().localName
                            });
                        }
                        tree.openElements.popUntilPopped('caption');
                        tree.clearActiveFormattingElements();
                        tree.setInsertionMode('inTable');
                    }
                };
                modes.inCaption.endTagTable = function (name) {
                    tree.parseError("unexpected-end-table-in-caption");
                    var ignoreEndTag = !tree.openElements.inTableScope('caption');
                    tree.insertionMode.processEndTag('caption');
                    if (!ignoreEndTag)
                        tree.insertionMode.processEndTag(name);
                };
                modes.inCaption.endTagIgnore = function (name) {
                    tree.parseError('unexpected-end-tag', { name: name });
                };
                modes.inCaption.endTagOther = function (name) {
                    modes.inBody.processEndTag(name);
                };
                modes.inCell = Object.create(modes.base);
                modes.inCell.start_tag_handlers = {
                    html: 'startTagHtml',
                    caption: 'startTagTableOther',
                    col: 'startTagTableOther',
                    colgroup: 'startTagTableOther',
                    tbody: 'startTagTableOther',
                    td: 'startTagTableOther',
                    tfoot: 'startTagTableOther',
                    th: 'startTagTableOther',
                    thead: 'startTagTableOther',
                    tr: 'startTagTableOther',
                    '-default': 'startTagOther'
                };
                modes.inCell.end_tag_handlers = {
                    td: 'endTagTableCell',
                    th: 'endTagTableCell',
                    body: 'endTagIgnore',
                    caption: 'endTagIgnore',
                    col: 'endTagIgnore',
                    colgroup: 'endTagIgnore',
                    html: 'endTagIgnore',
                    table: 'endTagImply',
                    tbody: 'endTagImply',
                    tfoot: 'endTagImply',
                    thead: 'endTagImply',
                    tr: 'endTagImply',
                    '-default': 'endTagOther'
                };
                modes.inCell.processCharacters = function (data) {
                    modes.inBody.processCharacters(data);
                };
                modes.inCell.startTagTableOther = function (name, attributes, selfClosing) {
                    if (tree.openElements.inTableScope('td') || tree.openElements.inTableScope('th')) {
                        this.closeCell();
                        tree.insertionMode.processStartTag(name, attributes, selfClosing);
                    }
                    else {
                        tree.parseError('unexpected-start-tag', { name: name });
                    }
                };
                modes.inCell.startTagOther = function (name, attributes, selfClosing) {
                    modes.inBody.processStartTag(name, attributes, selfClosing);
                };
                modes.inCell.endTagTableCell = function (name) {
                    if (tree.openElements.inTableScope(name)) {
                        tree.generateImpliedEndTags(name);
                        if (tree.currentStackItem().localName != name.toLowerCase()) {
                            tree.parseError('unexpected-cell-end-tag', { name: name });
                            tree.openElements.popUntilPopped(name);
                        }
                        else {
                            tree.popElement();
                        }
                        tree.clearActiveFormattingElements();
                        tree.setInsertionMode('inRow');
                    }
                    else {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                };
                modes.inCell.endTagIgnore = function (name) {
                    tree.parseError('unexpected-end-tag', { name: name });
                };
                modes.inCell.endTagImply = function (name) {
                    if (tree.openElements.inTableScope(name)) {
                        this.closeCell();
                        tree.insertionMode.processEndTag(name);
                    }
                    else {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                };
                modes.inCell.endTagOther = function (name) {
                    modes.inBody.processEndTag(name);
                };
                modes.inCell.closeCell = function () {
                    if (tree.openElements.inTableScope('td')) {
                        this.endTagTableCell('td');
                    }
                    else if (tree.openElements.inTableScope('th')) {
                        this.endTagTableCell('th');
                    }
                };
                modes.inColumnGroup = Object.create(modes.base);
                modes.inColumnGroup.start_tag_handlers = {
                    html: 'startTagHtml',
                    col: 'startTagCol',
                    '-default': 'startTagOther'
                };
                modes.inColumnGroup.end_tag_handlers = {
                    colgroup: 'endTagColgroup',
                    col: 'endTagCol',
                    '-default': 'endTagOther'
                };
                modes.inColumnGroup.ignoreEndTagColgroup = function () {
                    return tree.currentStackItem().localName == 'html';
                };
                modes.inColumnGroup.processCharacters = function (buffer) {
                    var leadingWhitespace = buffer.takeLeadingWhitespace();
                    if (leadingWhitespace)
                        tree.insertText(leadingWhitespace);
                    if (!buffer.length)
                        return;
                    var ignoreEndTag = this.ignoreEndTagColgroup();
                    this.endTagColgroup('colgroup');
                    if (!ignoreEndTag)
                        tree.insertionMode.processCharacters(buffer);
                };
                modes.inColumnGroup.startTagCol = function (name, attributes) {
                    tree.insertSelfClosingElement(name, attributes);
                };
                modes.inColumnGroup.startTagOther = function (name, attributes, selfClosing) {
                    var ignoreEndTag = this.ignoreEndTagColgroup();
                    this.endTagColgroup('colgroup');
                    if (!ignoreEndTag)
                        tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.inColumnGroup.endTagColgroup = function (name) {
                    if (this.ignoreEndTagColgroup()) {
                        assert.ok(tree.context);
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                    else {
                        tree.popElement();
                        tree.setInsertionMode('inTable');
                    }
                };
                modes.inColumnGroup.endTagCol = function (name) {
                    tree.parseError("no-end-tag", { name: 'col' });
                };
                modes.inColumnGroup.endTagOther = function (name) {
                    var ignoreEndTag = this.ignoreEndTagColgroup();
                    this.endTagColgroup('colgroup');
                    if (!ignoreEndTag)
                        tree.insertionMode.processEndTag(name);
                };
                modes.inForeignContent = Object.create(modes.base);
                modes.inForeignContent.processStartTag = function (name, attributes, selfClosing) {
                    if (['b', 'big', 'blockquote', 'body', 'br', 'center', 'code', 'dd', 'div', 'dl', 'dt', 'em', 'embed', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'hr', 'i', 'img', 'li', 'listing', 'menu', 'meta', 'nobr', 'ol', 'p', 'pre', 'ruby', 's', 'small', 'span', 'strong', 'strike', 'sub', 'sup', 'table', 'tt', 'u', 'ul', 'var'].indexOf(name) != -1
                        || (name == 'font' && attributes.some(function (attr) { return ['color', 'face', 'size'].indexOf(attr.nodeName) >= 0; }))) {
                        tree.parseError('unexpected-html-element-in-foreign-content', { name: name });
                        while (tree.currentStackItem().isForeign()
                            && !tree.currentStackItem().isHtmlIntegrationPoint()
                            && !tree.currentStackItem().isMathMLTextIntegrationPoint()) {
                            tree.openElements.pop();
                        }
                        tree.insertionMode.processStartTag(name, attributes, selfClosing);
                        return;
                    }
                    if (tree.currentStackItem().namespaceURI == "http://www.w3.org/1998/Math/MathML") {
                        attributes = tree.adjustMathMLAttributes(attributes);
                    }
                    if (tree.currentStackItem().namespaceURI == "http://www.w3.org/2000/svg") {
                        name = tree.adjustSVGTagNameCase(name);
                        attributes = tree.adjustSVGAttributes(attributes);
                    }
                    attributes = tree.adjustForeignAttributes(attributes);
                    tree.insertForeignElement(name, attributes, tree.currentStackItem().namespaceURI, selfClosing);
                };
                modes.inForeignContent.processEndTag = function (name) {
                    var node = tree.currentStackItem();
                    var index = tree.openElements.length - 1;
                    if (node.localName.toLowerCase() != name)
                        tree.parseError("unexpected-end-tag", { name: name });
                    while (true) {
                        if (index === 0)
                            break;
                        if (node.localName.toLowerCase() == name) {
                            while (tree.openElements.pop() != node)
                                ;
                            break;
                        }
                        index -= 1;
                        node = tree.openElements.item(index);
                        if (node.isForeign()) {
                            continue;
                        }
                        else {
                            tree.insertionMode.processEndTag(name);
                            break;
                        }
                    }
                };
                modes.inForeignContent.processCharacters = function (buffer) {
                    var characters = buffer.takeRemaining();
                    characters = characters.replace(/\u0000/g, function (match, index) {
                        tree.parseError('invalid-codepoint');
                        return '\uFFFD';
                    });
                    if (tree.framesetOk && !isAllWhitespaceOrReplacementCharacters(characters))
                        tree.framesetOk = false;
                    tree.insertText(characters);
                };
                modes.inHeadNoscript = Object.create(modes.base);
                modes.inHeadNoscript.start_tag_handlers = {
                    html: 'startTagHtml',
                    basefont: 'startTagBasefontBgsoundLinkMetaNoframesStyle',
                    bgsound: 'startTagBasefontBgsoundLinkMetaNoframesStyle',
                    link: 'startTagBasefontBgsoundLinkMetaNoframesStyle',
                    meta: 'startTagBasefontBgsoundLinkMetaNoframesStyle',
                    noframes: 'startTagBasefontBgsoundLinkMetaNoframesStyle',
                    style: 'startTagBasefontBgsoundLinkMetaNoframesStyle',
                    head: 'startTagHeadNoscript',
                    noscript: 'startTagHeadNoscript',
                    "-default": 'startTagOther'
                };
                modes.inHeadNoscript.end_tag_handlers = {
                    noscript: 'endTagNoscript',
                    br: 'endTagBr',
                    '-default': 'endTagOther'
                };
                modes.inHeadNoscript.processCharacters = function (buffer) {
                    var leadingWhitespace = buffer.takeLeadingWhitespace();
                    if (leadingWhitespace)
                        tree.insertText(leadingWhitespace);
                    if (!buffer.length)
                        return;
                    tree.parseError("unexpected-char-in-frameset");
                    this.anythingElse();
                    tree.insertionMode.processCharacters(buffer);
                };
                modes.inHeadNoscript.processComment = function (data) {
                    modes.inHead.processComment(data);
                };
                modes.inHeadNoscript.startTagBasefontBgsoundLinkMetaNoframesStyle = function (name, attributes) {
                    modes.inHead.processStartTag(name, attributes);
                };
                modes.inHeadNoscript.startTagHeadNoscript = function (name, attributes) {
                    tree.parseError("unexpected-start-tag-in-frameset", { name: name });
                };
                modes.inHeadNoscript.startTagOther = function (name, attributes) {
                    tree.parseError("unexpected-start-tag-in-frameset", { name: name });
                    this.anythingElse();
                    tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inHeadNoscript.endTagBr = function (name, attributes) {
                    tree.parseError("unexpected-end-tag-in-frameset", { name: name });
                    this.anythingElse();
                    tree.insertionMode.processEndTag(name, attributes);
                };
                modes.inHeadNoscript.endTagNoscript = function (name, attributes) {
                    tree.popElement();
                    tree.setInsertionMode('inHead');
                };
                modes.inHeadNoscript.endTagOther = function (name, attributes) {
                    tree.parseError("unexpected-end-tag-in-frameset", { name: name });
                };
                modes.inHeadNoscript.anythingElse = function () {
                    tree.popElement();
                    tree.setInsertionMode('inHead');
                };
                modes.inFrameset = Object.create(modes.base);
                modes.inFrameset.start_tag_handlers = {
                    html: 'startTagHtml',
                    frameset: 'startTagFrameset',
                    frame: 'startTagFrame',
                    noframes: 'startTagNoframes',
                    "-default": 'startTagOther'
                };
                modes.inFrameset.end_tag_handlers = {
                    frameset: 'endTagFrameset',
                    noframes: 'endTagNoframes',
                    '-default': 'endTagOther'
                };
                modes.inFrameset.processCharacters = function (data) {
                    tree.parseError("unexpected-char-in-frameset");
                };
                modes.inFrameset.startTagFrameset = function (name, attributes) {
                    tree.insertElement(name, attributes);
                };
                modes.inFrameset.startTagFrame = function (name, attributes) {
                    tree.insertSelfClosingElement(name, attributes);
                };
                modes.inFrameset.startTagNoframes = function (name, attributes) {
                    modes.inBody.processStartTag(name, attributes);
                };
                modes.inFrameset.startTagOther = function (name, attributes) {
                    tree.parseError("unexpected-start-tag-in-frameset", { name: name });
                };
                modes.inFrameset.endTagFrameset = function (name, attributes) {
                    if (tree.currentStackItem().localName == 'html') {
                        tree.parseError("unexpected-frameset-in-frameset-innerhtml");
                    }
                    else {
                        tree.popElement();
                    }
                    if (!tree.context && tree.currentStackItem().localName != 'frameset') {
                        tree.setInsertionMode('afterFrameset');
                    }
                };
                modes.inFrameset.endTagNoframes = function (name) {
                    modes.inBody.processEndTag(name);
                };
                modes.inFrameset.endTagOther = function (name) {
                    tree.parseError("unexpected-end-tag-in-frameset", { name: name });
                };
                modes.inTable = Object.create(modes.base);
                modes.inTable.start_tag_handlers = {
                    html: 'startTagHtml',
                    caption: 'startTagCaption',
                    colgroup: 'startTagColgroup',
                    col: 'startTagCol',
                    table: 'startTagTable',
                    tbody: 'startTagRowGroup',
                    tfoot: 'startTagRowGroup',
                    thead: 'startTagRowGroup',
                    td: 'startTagImplyTbody',
                    th: 'startTagImplyTbody',
                    tr: 'startTagImplyTbody',
                    style: 'startTagStyleScript',
                    script: 'startTagStyleScript',
                    input: 'startTagInput',
                    form: 'startTagForm',
                    '-default': 'startTagOther'
                };
                modes.inTable.end_tag_handlers = {
                    table: 'endTagTable',
                    body: 'endTagIgnore',
                    caption: 'endTagIgnore',
                    col: 'endTagIgnore',
                    colgroup: 'endTagIgnore',
                    html: 'endTagIgnore',
                    tbody: 'endTagIgnore',
                    td: 'endTagIgnore',
                    tfoot: 'endTagIgnore',
                    th: 'endTagIgnore',
                    thead: 'endTagIgnore',
                    tr: 'endTagIgnore',
                    '-default': 'endTagOther'
                };
                modes.inTable.processCharacters = function (data) {
                    if (tree.currentStackItem().isFosterParenting()) {
                        var originalInsertionMode = tree.insertionModeName;
                        tree.setInsertionMode('inTableText');
                        tree.originalInsertionMode = originalInsertionMode;
                        tree.insertionMode.processCharacters(data);
                    }
                    else {
                        tree.redirectAttachToFosterParent = true;
                        modes.inBody.processCharacters(data);
                        tree.redirectAttachToFosterParent = false;
                    }
                };
                modes.inTable.startTagCaption = function (name, attributes) {
                    tree.openElements.popUntilTableScopeMarker();
                    tree.activeFormattingElements.push(Marker);
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inCaption');
                };
                modes.inTable.startTagColgroup = function (name, attributes) {
                    tree.openElements.popUntilTableScopeMarker();
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inColumnGroup');
                };
                modes.inTable.startTagCol = function (name, attributes) {
                    this.startTagColgroup('colgroup', []);
                    tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inTable.startTagRowGroup = function (name, attributes) {
                    tree.openElements.popUntilTableScopeMarker();
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inTableBody');
                };
                modes.inTable.startTagImplyTbody = function (name, attributes) {
                    this.startTagRowGroup('tbody', []);
                    tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inTable.startTagTable = function (name, attributes) {
                    tree.parseError("unexpected-start-tag-implies-end-tag", { startName: "table", endName: "table" });
                    tree.insertionMode.processEndTag('table');
                    if (!tree.context)
                        tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inTable.startTagStyleScript = function (name, attributes) {
                    modes.inHead.processStartTag(name, attributes);
                };
                modes.inTable.startTagInput = function (name, attributes) {
                    for (var key in attributes) {
                        if (attributes[key].nodeName.toLowerCase() == 'type') {
                            if (attributes[key].nodeValue.toLowerCase() == 'hidden') {
                                tree.parseError("unexpected-hidden-input-in-table");
                                tree.insertElement(name, attributes);
                                tree.openElements.pop();
                                return;
                            }
                            break;
                        }
                    }
                    this.startTagOther(name, attributes);
                };
                modes.inTable.startTagForm = function (name, attributes) {
                    tree.parseError("unexpected-form-in-table");
                    if (!tree.form) {
                        tree.insertElement(name, attributes);
                        tree.form = tree.currentStackItem();
                        tree.openElements.pop();
                    }
                };
                modes.inTable.startTagOther = function (name, attributes, selfClosing) {
                    tree.parseError("unexpected-start-tag-implies-table-voodoo", { name: name });
                    tree.redirectAttachToFosterParent = true;
                    modes.inBody.processStartTag(name, attributes, selfClosing);
                    tree.redirectAttachToFosterParent = false;
                };
                modes.inTable.endTagTable = function (name) {
                    if (tree.openElements.inTableScope(name)) {
                        tree.generateImpliedEndTags();
                        if (tree.currentStackItem().localName != name) {
                            tree.parseError("end-tag-too-early-named", { gotName: 'table', expectedName: tree.currentStackItem().localName });
                        }
                        tree.openElements.popUntilPopped('table');
                        tree.resetInsertionMode();
                    }
                    else {
                        assert.ok(tree.context);
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                };
                modes.inTable.endTagIgnore = function (name) {
                    tree.parseError("unexpected-end-tag", { name: name });
                };
                modes.inTable.endTagOther = function (name) {
                    tree.parseError("unexpected-end-tag-implies-table-voodoo", { name: name });
                    tree.redirectAttachToFosterParent = true;
                    modes.inBody.processEndTag(name);
                    tree.redirectAttachToFosterParent = false;
                };
                modes.inTableText = Object.create(modes.base);
                modes.inTableText.flushCharacters = function () {
                    var characters = tree.pendingTableCharacters.join('');
                    if (!isAllWhitespace(characters)) {
                        tree.redirectAttachToFosterParent = true;
                        tree.reconstructActiveFormattingElements();
                        tree.insertText(characters);
                        tree.framesetOk = false;
                        tree.redirectAttachToFosterParent = false;
                    }
                    else {
                        tree.insertText(characters);
                    }
                    tree.pendingTableCharacters = [];
                };
                modes.inTableText.processComment = function (data) {
                    this.flushCharacters();
                    tree.setInsertionMode(tree.originalInsertionMode);
                    tree.insertionMode.processComment(data);
                };
                modes.inTableText.processEOF = function (data) {
                    this.flushCharacters();
                    tree.setInsertionMode(tree.originalInsertionMode);
                    tree.insertionMode.processEOF();
                };
                modes.inTableText.processCharacters = function (buffer) {
                    var characters = buffer.takeRemaining();
                    characters = characters.replace(/\u0000/g, function (match, index) {
                        tree.parseError("invalid-codepoint");
                        return '';
                    });
                    if (!characters)
                        return;
                    tree.pendingTableCharacters.push(characters);
                };
                modes.inTableText.processStartTag = function (name, attributes, selfClosing) {
                    this.flushCharacters();
                    tree.setInsertionMode(tree.originalInsertionMode);
                    tree.insertionMode.processStartTag(name, attributes, selfClosing);
                };
                modes.inTableText.processEndTag = function (name, attributes) {
                    this.flushCharacters();
                    tree.setInsertionMode(tree.originalInsertionMode);
                    tree.insertionMode.processEndTag(name, attributes);
                };
                modes.inTableBody = Object.create(modes.base);
                modes.inTableBody.start_tag_handlers = {
                    html: 'startTagHtml',
                    tr: 'startTagTr',
                    td: 'startTagTableCell',
                    th: 'startTagTableCell',
                    caption: 'startTagTableOther',
                    col: 'startTagTableOther',
                    colgroup: 'startTagTableOther',
                    tbody: 'startTagTableOther',
                    tfoot: 'startTagTableOther',
                    thead: 'startTagTableOther',
                    '-default': 'startTagOther'
                };
                modes.inTableBody.end_tag_handlers = {
                    table: 'endTagTable',
                    tbody: 'endTagTableRowGroup',
                    tfoot: 'endTagTableRowGroup',
                    thead: 'endTagTableRowGroup',
                    body: 'endTagIgnore',
                    caption: 'endTagIgnore',
                    col: 'endTagIgnore',
                    colgroup: 'endTagIgnore',
                    html: 'endTagIgnore',
                    td: 'endTagIgnore',
                    th: 'endTagIgnore',
                    tr: 'endTagIgnore',
                    '-default': 'endTagOther'
                };
                modes.inTableBody.processCharacters = function (data) {
                    modes.inTable.processCharacters(data);
                };
                modes.inTableBody.startTagTr = function (name, attributes) {
                    tree.openElements.popUntilTableBodyScopeMarker();
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inRow');
                };
                modes.inTableBody.startTagTableCell = function (name, attributes) {
                    tree.parseError("unexpected-cell-in-table-body", { name: name });
                    this.startTagTr('tr', []);
                    tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inTableBody.startTagTableOther = function (name, attributes) {
                    if (tree.openElements.inTableScope('tbody') || tree.openElements.inTableScope('thead') || tree.openElements.inTableScope('tfoot')) {
                        tree.openElements.popUntilTableBodyScopeMarker();
                        this.endTagTableRowGroup(tree.currentStackItem().localName);
                        tree.insertionMode.processStartTag(name, attributes);
                    }
                    else {
                        tree.parseError('unexpected-start-tag', { name: name });
                    }
                };
                modes.inTableBody.startTagOther = function (name, attributes) {
                    modes.inTable.processStartTag(name, attributes);
                };
                modes.inTableBody.endTagTableRowGroup = function (name) {
                    if (tree.openElements.inTableScope(name)) {
                        tree.openElements.popUntilTableBodyScopeMarker();
                        tree.popElement();
                        tree.setInsertionMode('inTable');
                    }
                    else {
                        tree.parseError('unexpected-end-tag-in-table-body', { name: name });
                    }
                };
                modes.inTableBody.endTagTable = function (name) {
                    if (tree.openElements.inTableScope('tbody') || tree.openElements.inTableScope('thead') || tree.openElements.inTableScope('tfoot')) {
                        tree.openElements.popUntilTableBodyScopeMarker();
                        this.endTagTableRowGroup(tree.currentStackItem().localName);
                        tree.insertionMode.processEndTag(name);
                    }
                    else {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                };
                modes.inTableBody.endTagIgnore = function (name) {
                    tree.parseError("unexpected-end-tag-in-table-body", { name: name });
                };
                modes.inTableBody.endTagOther = function (name) {
                    modes.inTable.processEndTag(name);
                };
                modes.inSelect = Object.create(modes.base);
                modes.inSelect.start_tag_handlers = {
                    html: 'startTagHtml',
                    option: 'startTagOption',
                    optgroup: 'startTagOptgroup',
                    select: 'startTagSelect',
                    input: 'startTagInput',
                    keygen: 'startTagInput',
                    textarea: 'startTagInput',
                    script: 'startTagScript',
                    '-default': 'startTagOther'
                };
                modes.inSelect.end_tag_handlers = {
                    option: 'endTagOption',
                    optgroup: 'endTagOptgroup',
                    select: 'endTagSelect',
                    caption: 'endTagTableElements',
                    table: 'endTagTableElements',
                    tbody: 'endTagTableElements',
                    tfoot: 'endTagTableElements',
                    thead: 'endTagTableElements',
                    tr: 'endTagTableElements',
                    td: 'endTagTableElements',
                    th: 'endTagTableElements',
                    '-default': 'endTagOther'
                };
                modes.inSelect.processCharacters = function (buffer) {
                    var data = buffer.takeRemaining();
                    data = data.replace(/\u0000/g, function (match, index) {
                        tree.parseError("invalid-codepoint");
                        return '';
                    });
                    if (!data)
                        return;
                    tree.insertText(data);
                };
                modes.inSelect.startTagOption = function (name, attributes) {
                    if (tree.currentStackItem().localName == 'option')
                        tree.popElement();
                    tree.insertElement(name, attributes);
                };
                modes.inSelect.startTagOptgroup = function (name, attributes) {
                    if (tree.currentStackItem().localName == 'option')
                        tree.popElement();
                    if (tree.currentStackItem().localName == 'optgroup')
                        tree.popElement();
                    tree.insertElement(name, attributes);
                };
                modes.inSelect.endTagOption = function (name) {
                    if (tree.currentStackItem().localName !== 'option') {
                        tree.parseError('unexpected-end-tag-in-select', { name: name });
                        return;
                    }
                    tree.popElement();
                };
                modes.inSelect.endTagOptgroup = function (name) {
                    if (tree.currentStackItem().localName == 'option' && tree.openElements.item(tree.openElements.length - 2).localName == 'optgroup') {
                        tree.popElement();
                    }
                    if (tree.currentStackItem().localName == 'optgroup') {
                        tree.popElement();
                    }
                    else {
                        tree.parseError('unexpected-end-tag-in-select', { name: 'optgroup' });
                    }
                };
                modes.inSelect.startTagSelect = function (name) {
                    tree.parseError("unexpected-select-in-select");
                    this.endTagSelect('select');
                };
                modes.inSelect.endTagSelect = function (name) {
                    if (tree.openElements.inTableScope('select')) {
                        tree.openElements.popUntilPopped('select');
                        tree.resetInsertionMode();
                    }
                    else {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                };
                modes.inSelect.startTagInput = function (name, attributes) {
                    tree.parseError("unexpected-input-in-select");
                    if (tree.openElements.inSelectScope('select')) {
                        this.endTagSelect('select');
                        tree.insertionMode.processStartTag(name, attributes);
                    }
                };
                modes.inSelect.startTagScript = function (name, attributes) {
                    modes.inHead.processStartTag(name, attributes);
                };
                modes.inSelect.endTagTableElements = function (name) {
                    tree.parseError('unexpected-end-tag-in-select', { name: name });
                    if (tree.openElements.inTableScope(name)) {
                        this.endTagSelect('select');
                        tree.insertionMode.processEndTag(name);
                    }
                };
                modes.inSelect.startTagOther = function (name, attributes) {
                    tree.parseError("unexpected-start-tag-in-select", { name: name });
                };
                modes.inSelect.endTagOther = function (name) {
                    tree.parseError('unexpected-end-tag-in-select', { name: name });
                };
                modes.inSelectInTable = Object.create(modes.base);
                modes.inSelectInTable.start_tag_handlers = {
                    caption: 'startTagTable',
                    table: 'startTagTable',
                    tbody: 'startTagTable',
                    tfoot: 'startTagTable',
                    thead: 'startTagTable',
                    tr: 'startTagTable',
                    td: 'startTagTable',
                    th: 'startTagTable',
                    '-default': 'startTagOther'
                };
                modes.inSelectInTable.end_tag_handlers = {
                    caption: 'endTagTable',
                    table: 'endTagTable',
                    tbody: 'endTagTable',
                    tfoot: 'endTagTable',
                    thead: 'endTagTable',
                    tr: 'endTagTable',
                    td: 'endTagTable',
                    th: 'endTagTable',
                    '-default': 'endTagOther'
                };
                modes.inSelectInTable.processCharacters = function (data) {
                    modes.inSelect.processCharacters(data);
                };
                modes.inSelectInTable.startTagTable = function (name, attributes) {
                    tree.parseError("unexpected-table-element-start-tag-in-select-in-table", { name: name });
                    this.endTagOther("select");
                    tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inSelectInTable.startTagOther = function (name, attributes, selfClosing) {
                    modes.inSelect.processStartTag(name, attributes, selfClosing);
                };
                modes.inSelectInTable.endTagTable = function (name) {
                    tree.parseError("unexpected-table-element-end-tag-in-select-in-table", { name: name });
                    if (tree.openElements.inTableScope(name)) {
                        this.endTagOther("select");
                        tree.insertionMode.processEndTag(name);
                    }
                };
                modes.inSelectInTable.endTagOther = function (name) {
                    modes.inSelect.processEndTag(name);
                };
                modes.inRow = Object.create(modes.base);
                modes.inRow.start_tag_handlers = {
                    html: 'startTagHtml',
                    td: 'startTagTableCell',
                    th: 'startTagTableCell',
                    caption: 'startTagTableOther',
                    col: 'startTagTableOther',
                    colgroup: 'startTagTableOther',
                    tbody: 'startTagTableOther',
                    tfoot: 'startTagTableOther',
                    thead: 'startTagTableOther',
                    tr: 'startTagTableOther',
                    '-default': 'startTagOther'
                };
                modes.inRow.end_tag_handlers = {
                    tr: 'endTagTr',
                    table: 'endTagTable',
                    tbody: 'endTagTableRowGroup',
                    tfoot: 'endTagTableRowGroup',
                    thead: 'endTagTableRowGroup',
                    body: 'endTagIgnore',
                    caption: 'endTagIgnore',
                    col: 'endTagIgnore',
                    colgroup: 'endTagIgnore',
                    html: 'endTagIgnore',
                    td: 'endTagIgnore',
                    th: 'endTagIgnore',
                    '-default': 'endTagOther'
                };
                modes.inRow.processCharacters = function (data) {
                    modes.inTable.processCharacters(data);
                };
                modes.inRow.startTagTableCell = function (name, attributes) {
                    tree.openElements.popUntilTableRowScopeMarker();
                    tree.insertElement(name, attributes);
                    tree.setInsertionMode('inCell');
                    tree.activeFormattingElements.push(Marker);
                };
                modes.inRow.startTagTableOther = function (name, attributes) {
                    var ignoreEndTag = this.ignoreEndTagTr();
                    this.endTagTr('tr');
                    if (!ignoreEndTag)
                        tree.insertionMode.processStartTag(name, attributes);
                };
                modes.inRow.startTagOther = function (name, attributes, selfClosing) {
                    modes.inTable.processStartTag(name, attributes, selfClosing);
                };
                modes.inRow.endTagTr = function (name) {
                    if (this.ignoreEndTagTr()) {
                        assert.ok(tree.context);
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                    else {
                        tree.openElements.popUntilTableRowScopeMarker();
                        tree.popElement();
                        tree.setInsertionMode('inTableBody');
                    }
                };
                modes.inRow.endTagTable = function (name) {
                    var ignoreEndTag = this.ignoreEndTagTr();
                    this.endTagTr('tr');
                    if (!ignoreEndTag)
                        tree.insertionMode.processEndTag(name);
                };
                modes.inRow.endTagTableRowGroup = function (name) {
                    if (tree.openElements.inTableScope(name)) {
                        this.endTagTr('tr');
                        tree.insertionMode.processEndTag(name);
                    }
                    else {
                        tree.parseError('unexpected-end-tag', { name: name });
                    }
                };
                modes.inRow.endTagIgnore = function (name) {
                    tree.parseError("unexpected-end-tag-in-table-row", { name: name });
                };
                modes.inRow.endTagOther = function (name) {
                    modes.inTable.processEndTag(name);
                };
                modes.inRow.ignoreEndTagTr = function () {
                    return !tree.openElements.inTableScope('tr');
                };
                modes.afterAfterFrameset = Object.create(modes.base);
                modes.afterAfterFrameset.start_tag_handlers = {
                    html: 'startTagHtml',
                    noframes: 'startTagNoFrames',
                    '-default': 'startTagOther'
                };
                modes.afterAfterFrameset.processEOF = function () { };
                modes.afterAfterFrameset.processComment = function (data) {
                    tree.insertComment(data, tree.document);
                };
                modes.afterAfterFrameset.processCharacters = function (buffer) {
                    var characters = buffer.takeRemaining();
                    var whitespace = "";
                    for (var i = 0; i < characters.length; i++) {
                        var ch = characters[i];
                        if (isWhitespace(ch))
                            whitespace += ch;
                    }
                    if (whitespace) {
                        tree.reconstructActiveFormattingElements();
                        tree.insertText(whitespace);
                    }
                    if (whitespace.length < characters.length)
                        tree.parseError('expected-eof-but-got-char');
                };
                modes.afterAfterFrameset.startTagNoFrames = function (name, attributes) {
                    modes.inHead.processStartTag(name, attributes);
                };
                modes.afterAfterFrameset.startTagOther = function (name, attributes, selfClosing) {
                    tree.parseError('expected-eof-but-got-start-tag', { name: name });
                };
                modes.afterAfterFrameset.processEndTag = function (name, attributes) {
                    tree.parseError('expected-eof-but-got-end-tag', { name: name });
                };
                modes.text = Object.create(modes.base);
                modes.text.start_tag_handlers = {
                    '-default': 'startTagOther'
                };
                modes.text.end_tag_handlers = {
                    script: 'endTagScript',
                    '-default': 'endTagOther'
                };
                modes.text.processCharacters = function (buffer) {
                    if (tree.shouldSkipLeadingNewline) {
                        tree.shouldSkipLeadingNewline = false;
                        buffer.skipAtMostOneLeadingNewline();
                    }
                    var data = buffer.takeRemaining();
                    if (!data)
                        return;
                    tree.insertText(data);
                };
                modes.text.processEOF = function () {
                    tree.parseError("expected-named-closing-tag-but-got-eof", { name: tree.currentStackItem().localName });
                    tree.openElements.pop();
                    tree.setInsertionMode(tree.originalInsertionMode);
                    tree.insertionMode.processEOF();
                };
                modes.text.startTagOther = function (name) {
                    throw "Tried to process start tag " + name + " in RCDATA/RAWTEXT mode";
                };
                modes.text.endTagScript = function (name) {
                    var node = tree.openElements.pop();
                    assert.ok(node.localName == 'script');
                    tree.setInsertionMode(tree.originalInsertionMode);
                };
                modes.text.endTagOther = function (name) {
                    tree.openElements.pop();
                    tree.setInsertionMode(tree.originalInsertionMode);
                };
            }
            TreeBuilder.prototype.setInsertionMode = function (name) {
                this.insertionMode = this.insertionModes[name];
                this.insertionModeName = name;
            };
            TreeBuilder.prototype.adoptionAgencyEndTag = function (name) {
                var outerIterationLimit = 8;
                var innerIterationLimit = 3;
                var formattingElement;
                function isActiveFormattingElement(el) {
                    return el === formattingElement;
                }
                var outerLoopCounter = 0;
                while (outerLoopCounter++ < outerIterationLimit) {
                    formattingElement = this.elementInActiveFormattingElements(name);
                    if (!formattingElement || (this.openElements.contains(formattingElement) && !this.openElements.inScope(formattingElement.localName))) {
                        this.parseError('adoption-agency-1.1', { name: name });
                        return false;
                    }
                    if (!this.openElements.contains(formattingElement)) {
                        this.parseError('adoption-agency-1.2', { name: name });
                        this.removeElementFromActiveFormattingElements(formattingElement);
                        return true;
                    }
                    if (!this.openElements.inScope(formattingElement.localName)) {
                        this.parseError('adoption-agency-4.4', { name: name });
                    }
                    if (formattingElement != this.currentStackItem()) {
                        this.parseError('adoption-agency-1.3', { name: name });
                    }
                    var furthestBlock = this.openElements.furthestBlockForFormattingElement(formattingElement.node);
                    if (!furthestBlock) {
                        this.openElements.remove_openElements_until(isActiveFormattingElement);
                        this.removeElementFromActiveFormattingElements(formattingElement);
                        return true;
                    }
                    var afeIndex = this.openElements.elements.indexOf(formattingElement);
                    var commonAncestor = this.openElements.item(afeIndex - 1);
                    var bookmark = this.activeFormattingElements.indexOf(formattingElement);
                    var node = furthestBlock;
                    var lastNode = furthestBlock;
                    var index = this.openElements.elements.indexOf(node);
                    var innerLoopCounter = 0;
                    while (innerLoopCounter++ < innerIterationLimit) {
                        index -= 1;
                        node = this.openElements.item(index);
                        if (this.activeFormattingElements.indexOf(node) < 0) {
                            this.openElements.elements.splice(index, 1);
                            continue;
                        }
                        if (node == formattingElement)
                            break;
                        if (lastNode == furthestBlock)
                            bookmark = this.activeFormattingElements.indexOf(node) + 1;
                        var clone = this.createElement(node.namespaceURI, node.localName, node.attributes);
                        var newNode = new StackItem(node.namespaceURI, node.localName, node.attributes, clone);
                        this.activeFormattingElements[this.activeFormattingElements.indexOf(node)] = newNode;
                        this.openElements.elements[this.openElements.elements.indexOf(node)] = newNode;
                        node = newNode;
                        this.detachFromParent(lastNode.node);
                        this.attachNode(lastNode.node, node.node);
                        lastNode = node;
                    }
                    this.detachFromParent(lastNode.node);
                    if (commonAncestor.isFosterParenting()) {
                        this.insertIntoFosterParent(lastNode.node);
                    }
                    else {
                        this.attachNode(lastNode.node, commonAncestor.node);
                    }
                    var clone = this.createElement("http://www.w3.org/1999/xhtml", formattingElement.localName, formattingElement.attributes);
                    var formattingClone = new StackItem(formattingElement.namespaceURI, formattingElement.localName, formattingElement.attributes, clone);
                    this.reparentChildren(furthestBlock.node, clone);
                    this.attachNode(clone, furthestBlock.node);
                    this.removeElementFromActiveFormattingElements(formattingElement);
                    this.activeFormattingElements.splice(Math.min(bookmark, this.activeFormattingElements.length), 0, formattingClone);
                    this.openElements.remove(formattingElement);
                    this.openElements.elements.splice(this.openElements.elements.indexOf(furthestBlock) + 1, 0, formattingClone);
                }
                return true;
            };
            TreeBuilder.prototype.start = function () {
                throw "Not mplemented";
            };
            TreeBuilder.prototype.startTokenization = function (tokenizer) {
                this.tokenizer = tokenizer;
                this.compatMode = "no quirks";
                this.originalInsertionMode = "initial";
                this.framesetOk = true;
                this.openElements = new ElementStack();
                this.activeFormattingElements = [];
                this.start();
                if (this.context) {
                    switch (this.context) {
                        case 'title':
                        case 'textarea':
                            this.tokenizer.setState(Tokenizer.RCDATA);
                            break;
                        case 'style':
                        case 'xmp':
                        case 'iframe':
                        case 'noembed':
                        case 'noframes':
                            this.tokenizer.setState(Tokenizer.RAWTEXT);
                            break;
                        case 'script':
                            this.tokenizer.setState(Tokenizer.SCRIPT_DATA);
                            break;
                        case 'noscript':
                            if (this.scriptingEnabled)
                                this.tokenizer.setState(Tokenizer.RAWTEXT);
                            break;
                        case 'plaintext':
                            this.tokenizer.setState(Tokenizer.PLAINTEXT);
                            break;
                    }
                    this.insertHtmlElement();
                    this.resetInsertionMode();
                }
                else {
                    this.setInsertionMode('initial');
                }
            };
            TreeBuilder.prototype.processToken = function (token) {
                this.selfClosingFlagAcknowledged = false;
                var currentNode = this.openElements.top || null;
                var insertionMode;
                if (!currentNode || !currentNode.isForeign() ||
                    (currentNode.isMathMLTextIntegrationPoint() &&
                        ((token.type == 'StartTag' &&
                            !(token.name in { mglyph: 0, malignmark: 0 })) ||
                            (token.type === 'Characters'))) ||
                    (currentNode.namespaceURI == "http://www.w3.org/1998/Math/MathML" &&
                        currentNode.localName == 'annotation-xml' &&
                        token.type == 'StartTag' && token.name == 'svg') ||
                    (currentNode.isHtmlIntegrationPoint() &&
                        token.type in { StartTag: 0, Characters: 0 }) ||
                    token.type == 'EOF') {
                    insertionMode = this.insertionMode;
                }
                else {
                    insertionMode = this.insertionModes.inForeignContent;
                }
                switch (token.type) {
                    case 'Characters':
                        var buffer = new CharacterBuffer(token.data);
                        insertionMode.processCharacters(buffer);
                        break;
                    case 'Comment':
                        insertionMode.processComment(token.data);
                        break;
                    case 'StartTag':
                        insertionMode.processStartTag(token.name, token.data, token.selfClosing);
                        break;
                    case 'EndTag':
                        insertionMode.processEndTag(token.name);
                        break;
                    case 'Doctype':
                        insertionMode.processDoctype(token.name, token.publicId, token.systemId, token.forceQuirks);
                        break;
                    case 'EOF':
                        insertionMode.processEOF();
                        break;
                }
            };
            TreeBuilder.prototype.isCdataSectionAllowed = function () {
                return this.openElements.length > 0 && this.currentStackItem().isForeign();
            };
            TreeBuilder.prototype.isSelfClosingFlagAcknowledged = function () {
                return this.selfClosingFlagAcknowledged;
            };
            TreeBuilder.prototype.createElement = function (namespaceURI, localName, attributes) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.attachNode = function (child, parent) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.attachNodeToFosterParent = function (child, table, stackParent) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.detachFromParent = function (node) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.addAttributesToElement = function (element, attributes) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.insertHtmlElement = function (attributes) {
                var root = this.createElement("http://www.w3.org/1999/xhtml", 'html', attributes);
                this.attachNode(root, this.document);
                this.openElements.pushHtmlElement(new StackItem("http://www.w3.org/1999/xhtml", 'html', attributes, root));
                return root;
            };
            TreeBuilder.prototype.insertHeadElement = function (attributes) {
                var element = this.createElement("http://www.w3.org/1999/xhtml", "head", attributes);
                this.head = new StackItem("http://www.w3.org/1999/xhtml", "head", attributes, element);
                this.attachNode(element, this.openElements.top.node);
                this.openElements.pushHeadElement(this.head);
                return element;
            };
            TreeBuilder.prototype.insertBodyElement = function (attributes) {
                var element = this.createElement("http://www.w3.org/1999/xhtml", "body", attributes);
                this.attachNode(element, this.openElements.top.node);
                this.openElements.pushBodyElement(new StackItem("http://www.w3.org/1999/xhtml", "body", attributes, element));
                return element;
            };
            TreeBuilder.prototype.insertIntoFosterParent = function (node) {
                var tableIndex = this.openElements.findIndex('table');
                var tableElement = this.openElements.item(tableIndex).node;
                if (tableIndex === 0)
                    return this.attachNode(node, tableElement);
                this.attachNodeToFosterParent(node, tableElement, this.openElements.item(tableIndex - 1).node);
            };
            TreeBuilder.prototype.insertElement = function (name, attributes, namespaceURI, selfClosing) {
                if (!namespaceURI)
                    namespaceURI = "http://www.w3.org/1999/xhtml";
                var element = this.createElement(namespaceURI, name, attributes);
                if (this.shouldFosterParent())
                    this.insertIntoFosterParent(element);
                else
                    this.attachNode(element, this.openElements.top.node);
                if (!selfClosing)
                    this.openElements.push(new StackItem(namespaceURI, name, attributes, element));
            };
            TreeBuilder.prototype.insertFormattingElement = function (name, attributes) {
                this.insertElement(name, attributes, "http://www.w3.org/1999/xhtml");
                this.appendElementToActiveFormattingElements(this.currentStackItem());
            };
            TreeBuilder.prototype.insertSelfClosingElement = function (name, attributes) {
                this.selfClosingFlagAcknowledged = true;
                this.insertElement(name, attributes, "http://www.w3.org/1999/xhtml", true);
            };
            TreeBuilder.prototype.insertForeignElement = function (name, attributes, namespaceURI, selfClosing) {
                if (selfClosing)
                    this.selfClosingFlagAcknowledged = true;
                this.insertElement(name, attributes, namespaceURI, selfClosing);
            };
            TreeBuilder.prototype.insertComment = function (data, parent) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.insertDoctype = function (name, publicId, systemId) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.insertText = function (data) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.currentStackItem = function () {
                return this.openElements.top;
            };
            TreeBuilder.prototype.popElement = function () {
                return this.openElements.pop();
            };
            TreeBuilder.prototype.shouldFosterParent = function () {
                return this.redirectAttachToFosterParent && this.currentStackItem().isFosterParenting();
            };
            TreeBuilder.prototype.generateImpliedEndTags = function (exclude) {
                var name = this.openElements.top.localName;
                if (['dd', 'dt', 'li', 'option', 'optgroup', 'p', 'rp', 'rt'].indexOf(name) != -1 && name != exclude) {
                    this.popElement();
                    this.generateImpliedEndTags(exclude);
                }
            };
            TreeBuilder.prototype.reconstructActiveFormattingElements = function () {
                if (this.activeFormattingElements.length === 0)
                    return;
                var i = this.activeFormattingElements.length - 1;
                var entry = this.activeFormattingElements[i];
                if (entry == Marker || this.openElements.contains(entry))
                    return;
                while (entry != Marker && !this.openElements.contains(entry)) {
                    i -= 1;
                    entry = this.activeFormattingElements[i];
                    if (!entry)
                        break;
                }
                while (true) {
                    i += 1;
                    entry = this.activeFormattingElements[i];
                    this.insertElement(entry.localName, entry.attributes);
                    var element = this.currentStackItem();
                    this.activeFormattingElements[i] = element;
                    if (element == this.activeFormattingElements[this.activeFormattingElements.length - 1])
                        break;
                }
            };
            TreeBuilder.prototype.ensureNoahsArkCondition = function (item) {
                var kNoahsArkCapacity = 3;
                if (this.activeFormattingElements.length < kNoahsArkCapacity)
                    return;
                var candidates = [];
                var newItemAttributeCount = item.attributes.length;
                for (var i = this.activeFormattingElements.length - 1; i >= 0; i--) {
                    var candidate = this.activeFormattingElements[i];
                    if (candidate === Marker)
                        break;
                    if (item.localName !== candidate.localName || item.namespaceURI !== candidate.namespaceURI)
                        continue;
                    if (candidate.attributes.length != newItemAttributeCount)
                        continue;
                    candidates.push(candidate);
                }
                if (candidates.length < kNoahsArkCapacity)
                    return;
                var remainingCandidates = [];
                var attributes = item.attributes;
                for (var i = 0; i < attributes.length; i++) {
                    var attribute = attributes[i];
                    for (var j = 0; j < candidates.length; j++) {
                        var candidate = candidates[j];
                        var candidateAttribute = getAttribute(candidate, attribute.nodeName);
                        if (candidateAttribute && candidateAttribute.nodeValue === attribute.nodeValue)
                            remainingCandidates.push(candidate);
                    }
                    if (remainingCandidates.length < kNoahsArkCapacity)
                        return;
                    candidates = remainingCandidates;
                    remainingCandidates = [];
                }
                for (var i = kNoahsArkCapacity - 1; i < candidates.length; i++)
                    this.removeElementFromActiveFormattingElements(candidates[i]);
            };
            TreeBuilder.prototype.appendElementToActiveFormattingElements = function (item) {
                this.ensureNoahsArkCondition(item);
                this.activeFormattingElements.push(item);
            };
            TreeBuilder.prototype.removeElementFromActiveFormattingElements = function (item) {
                var index = this.activeFormattingElements.indexOf(item);
                if (index >= 0)
                    this.activeFormattingElements.splice(index, 1);
            };
            TreeBuilder.prototype.elementInActiveFormattingElements = function (name) {
                var els = this.activeFormattingElements;
                for (var i = els.length - 1; i >= 0; i--) {
                    if (els[i] == Marker)
                        break;
                    if (els[i].localName == name)
                        return els[i];
                }
                return false;
            };
            TreeBuilder.prototype.clearActiveFormattingElements = function () {
                while (!(this.activeFormattingElements.length === 0 || this.activeFormattingElements.pop() == Marker))
                    ;
            };
            TreeBuilder.prototype.reparentChildren = function (oldParent, newParent) {
                throw new Error("Not implemented");
            };
            TreeBuilder.prototype.setFragmentContext = function (context) {
                this.context = context;
            };
            TreeBuilder.prototype.parseError = function (code, args) {
                if (!this.errorHandler)
                    return;
                var message = formatMessage(messages[code], args);
                this.errorHandler.error(message, this.tokenizer._inputStream.location(), code);
            };
            TreeBuilder.prototype.resetInsertionMode = function () {
                var last = false;
                var node = null;
                for (var i = this.openElements.length - 1; i >= 0; i--) {
                    node = this.openElements.item(i);
                    if (i === 0) {
                        assert.ok(this.context);
                        last = true;
                        node = new StackItem("http://www.w3.org/1999/xhtml", this.context, [], null);
                    }
                    if (node.namespaceURI === "http://www.w3.org/1999/xhtml") {
                        if (node.localName === 'select')
                            return this.setInsertionMode('inSelect');
                        if (node.localName === 'td' || node.localName === 'th')
                            return this.setInsertionMode('inCell');
                        if (node.localName === 'tr')
                            return this.setInsertionMode('inRow');
                        if (node.localName === 'tbody' || node.localName === 'thead' || node.localName === 'tfoot')
                            return this.setInsertionMode('inTableBody');
                        if (node.localName === 'caption')
                            return this.setInsertionMode('inCaption');
                        if (node.localName === 'colgroup')
                            return this.setInsertionMode('inColumnGroup');
                        if (node.localName === 'table')
                            return this.setInsertionMode('inTable');
                        if (node.localName === 'head' && !last)
                            return this.setInsertionMode('inHead');
                        if (node.localName === 'body')
                            return this.setInsertionMode('inBody');
                        if (node.localName === 'frameset')
                            return this.setInsertionMode('inFrameset');
                        if (node.localName === 'html')
                            if (!this.openElements.headElement)
                                return this.setInsertionMode('beforeHead');
                            else
                                return this.setInsertionMode('afterHead');
                    }
                    if (last)
                        return this.setInsertionMode('inBody');
                }
            };
            TreeBuilder.prototype.processGenericRCDATAStartTag = function (name, attributes) {
                this.insertElement(name, attributes);
                this.tokenizer.setState(Tokenizer.RCDATA);
                this.originalInsertionMode = this.insertionModeName;
                this.setInsertionMode('text');
            };
            TreeBuilder.prototype.processGenericRawTextStartTag = function (name, attributes) {
                this.insertElement(name, attributes);
                this.tokenizer.setState(Tokenizer.RAWTEXT);
                this.originalInsertionMode = this.insertionModeName;
                this.setInsertionMode('text');
            };
            TreeBuilder.prototype.adjustMathMLAttributes = function (attributes) {
                attributes.forEach(function (a) {
                    a.namespaceURI = "http://www.w3.org/1998/Math/MathML";
                    if (constants.MATHMLAttributeMap[a.nodeName])
                        a.nodeName = constants.MATHMLAttributeMap[a.nodeName];
                });
                return attributes;
            };
            TreeBuilder.prototype.adjustSVGTagNameCase = function (name) {
                return constants.SVGTagMap[name] || name;
            };
            TreeBuilder.prototype.adjustSVGAttributes = function (attributes) {
                attributes.forEach(function (a) {
                    a.namespaceURI = "http://www.w3.org/2000/svg";
                    if (constants.SVGAttributeMap[a.nodeName])
                        a.nodeName = constants.SVGAttributeMap[a.nodeName];
                });
                return attributes;
            };
            TreeBuilder.prototype.adjustForeignAttributes = function (attributes) {
                for (var i = 0; i < attributes.length; i++) {
                    var attribute = attributes[i];
                    var adjusted = constants.ForeignAttributeMap[attribute.nodeName];
                    if (adjusted) {
                        attribute.nodeName = adjusted.localName;
                        attribute.prefix = adjusted.prefix;
                        attribute.namespaceURI = adjusted.namespaceURI;
                    }
                }
                return attributes;
            };
            function formatMessage(format, args) {
                return format.replace(new RegExp('{[0-9a-z-]+}', 'gi'), function (match) {
                    return args[match.slice(1, -1)] || match;
                });
            }
        },
        { "./ElementStack": 1, "./StackItem": 4, "./Tokenizer": 5, "./constants": 7, "./messages.json": 8, "assert": 13, "events": 16 }],
    7: [function (_dereq_, module, exports) {
        },
        {}],
    8: [function (_dereq_, module, exports) {
        },
        {}],
    9: [function (_dereq_, module, exports) {
            var SAXTreeBuilder = _dereq_('./SAXTreeBuilder').SAXTreeBuilder;
            var Tokenizer = _dereq_('../Tokenizer').Tokenizer;
            var TreeParser = _dereq_('./TreeParser').TreeParser;
            function SAXParser() {
                this.contentHandler = null;
                this._errorHandler = null;
                this._treeBuilder = new SAXTreeBuilder();
                this._tokenizer = new Tokenizer(this._treeBuilder);
                this._scriptingEnabled = false;
            }
            SAXParser.prototype.parse = function (source) {
                this._tokenizer.tokenize(source);
                var document = this._treeBuilder.document;
                if (document) {
                    new TreeParser(this.contentHandler).parse(document);
                }
            };
            SAXParser.prototype.parseFragment = function (source, context) {
                this._treeBuilder.setFragmentContext(context);
                this._tokenizer.tokenize(source);
                var fragment = this._treeBuilder.getFragment();
                if (fragment) {
                    new TreeParser(this.contentHandler).parse(fragment);
                }
            };
            Object.defineProperty(SAXParser.prototype, 'scriptingEnabled', {
                get: function () {
                    return this._scriptingEnabled;
                },
                set: function (value) {
                    this._scriptingEnabled = value;
                    this._treeBuilder.scriptingEnabled = value;
                }
            });
            Object.defineProperty(SAXParser.prototype, 'errorHandler', {
                get: function () {
                    return this._errorHandler;
                },
                set: function (value) {
                    this._errorHandler = value;
                    this._treeBuilder.errorHandler = value;
                }
            });
        },
        { "../Tokenizer": 5, "./SAXTreeBuilder": 10, "./TreeParser": 11 }],
    10: [function (_dereq_, module, exports) {
            var util = _dereq_('util');
            var TreeBuilder = _dereq_('../TreeBuilder').TreeBuilder;
            function SAXTreeBuilder() {
                TreeBuilder.call(this);
            }
            util.inherits(SAXTreeBuilder, TreeBuilder);
            SAXTreeBuilder.prototype.start = function (tokenizer) {
                this.document = new Document(this.tokenizer);
            };
            SAXTreeBuilder.prototype.end = function () {
                this.document.endLocator = this.tokenizer;
            };
            SAXTreeBuilder.prototype.insertDoctype = function (name, publicId, systemId) {
                var doctype = new DTD(this.tokenizer, name, publicId, systemId);
                doctype.endLocator = this.tokenizer;
                this.document.appendChild(doctype);
            };
            SAXTreeBuilder.prototype.createElement = function (namespaceURI, localName, attributes) {
                var element = new Element(this.tokenizer, namespaceURI, localName, localName, attributes || []);
                return element;
            };
            SAXTreeBuilder.prototype.insertComment = function (data, parent) {
                if (!parent)
                    parent = this.currentStackItem();
                var comment = new Comment(this.tokenizer, data);
                parent.appendChild(comment);
            };
            SAXTreeBuilder.prototype.appendCharacters = function (parent, data) {
                var text = new Characters(this.tokenizer, data);
                parent.appendChild(text);
            };
            SAXTreeBuilder.prototype.insertText = function (data) {
                if (this.redirectAttachToFosterParent && this.openElements.top.isFosterParenting()) {
                    var tableIndex = this.openElements.findIndex('table');
                    var tableItem = this.openElements.item(tableIndex);
                    var table = tableItem.node;
                    if (tableIndex === 0) {
                        return this.appendCharacters(table, data);
                    }
                    var text = new Characters(this.tokenizer, data);
                    var parent = table.parentNode;
                    if (parent) {
                        parent.insertBetween(text, table.previousSibling, table);
                        return;
                    }
                    var stackParent = this.openElements.item(tableIndex - 1).node;
                    stackParent.appendChild(text);
                    return;
                }
                this.appendCharacters(this.currentStackItem().node, data);
            };
            SAXTreeBuilder.prototype.attachNode = function (node, parent) {
                parent.appendChild(node);
            };
            SAXTreeBuilder.prototype.attachNodeToFosterParent = function (child, table, stackParent) {
                var parent = table.parentNode;
                if (parent)
                    parent.insertBetween(child, table.previousSibling, table);
                else
                    stackParent.appendChild(child);
            };
            SAXTreeBuilder.prototype.detachFromParent = function (element) {
                element.detach();
            };
            SAXTreeBuilder.prototype.reparentChildren = function (oldParent, newParent) {
                newParent.appendChildren(oldParent.firstChild);
            };
            SAXTreeBuilder.prototype.getFragment = function () {
                var fragment = new DocumentFragment();
                this.reparentChildren(this.openElements.rootNode, fragment);
                return fragment;
            };
            function getAttribute(node, name) {
                for (var i = 0; i < node.attributes.length; i++) {
                    var attribute = node.attributes[i];
                    if (attribute.nodeName === name)
                        return attribute.nodeValue;
                }
            }
            SAXTreeBuilder.prototype.addAttributesToElement = function (element, attributes) {
                for (var i = 0; i < attributes.length; i++) {
                    var attribute = attributes[i];
                    if (!getAttribute(element, attribute.nodeName))
                        element.attributes.push(attribute);
                }
            };
            var NodeType = {
                CDATA: 1,
                CHARACTERS: 2,
                COMMENT: 3,
                DOCUMENT: 4,
                DOCUMENT_FRAGMENT: 5,
                DTD: 6,
                ELEMENT: 7,
                ENTITY: 8,
                IGNORABLE_WHITESPACE: 9,
                PROCESSING_INSTRUCTION: 10,
                SKIPPED_ENTITY: 11
            };
            function Node(locator) {
                if (!locator) {
                    this.columnNumber = -1;
                    this.lineNumber = -1;
                }
                else {
                    this.columnNumber = locator.columnNumber;
                    this.lineNumber = locator.lineNumber;
                }
                this.parentNode = null;
                this.nextSibling = null;
                this.firstChild = null;
            }
            Node.prototype.visit = function (treeParser) {
                throw new Error("Not Implemented");
            };
            Node.prototype.revisit = function (treeParser) {
                return;
            };
            Node.prototype.detach = function () {
                if (this.parentNode !== null) {
                    this.parentNode.removeChild(this);
                    this.parentNode = null;
                }
            };
            Object.defineProperty(Node.prototype, 'previousSibling', {
                get: function () {
                    var prev = null;
                    var next = this.parentNode.firstChild;
                    for (;;) {
                        if (this == next) {
                            return prev;
                        }
                        prev = next;
                        next = next.nextSibling;
                    }
                }
            });
            function ParentNode(locator) {
                Node.call(this, locator);
                this.lastChild = null;
                this._endLocator = null;
            }
            ParentNode.prototype = Object.create(Node.prototype);
            ParentNode.prototype.insertBefore = function (child, sibling) {
                if (!sibling) {
                    return this.appendChild(child);
                }
                child.detach();
                child.parentNode = this;
                if (this.firstChild == sibling) {
                    child.nextSibling = sibling;
                    this.firstChild = child;
                }
                else {
                    var prev = this.firstChild;
                    var next = this.firstChild.nextSibling;
                    while (next != sibling) {
                        prev = next;
                        next = next.nextSibling;
                    }
                    prev.nextSibling = child;
                    child.nextSibling = next;
                }
                return child;
            };
            ParentNode.prototype.insertBetween = function (child, prev, next) {
                if (!next) {
                    return this.appendChild(child);
                }
                child.detach();
                child.parentNode = this;
                child.nextSibling = next;
                if (!prev) {
                    firstChild = child;
                }
                else {
                    prev.nextSibling = child;
                }
                return child;
            };
            ParentNode.prototype.appendChild = function (child) {
                child.detach();
                child.parentNode = this;
                if (!this.firstChild) {
                    this.firstChild = child;
                }
                else {
                    this.lastChild.nextSibling = child;
                }
                this.lastChild = child;
                return child;
            };
            ParentNode.prototype.appendChildren = function (parent) {
                var child = parent.firstChild;
                if (!child) {
                    return;
                }
                var another = parent;
                if (!this.firstChild) {
                    this.firstChild = child;
                }
                else {
                    this.lastChild.nextSibling = child;
                }
                this.lastChild = another.lastChild;
                do {
                    child.parentNode = this;
                } while ((child = child.nextSibling));
                another.firstChild = null;
                another.lastChild = null;
            };
            ParentNode.prototype.removeChild = function (node) {
                if (this.firstChild == node) {
                    this.firstChild = node.nextSibling;
                    if (this.lastChild == node) {
                        this.lastChild = null;
                    }
                }
                else {
                    var prev = this.firstChild;
                    var next = this.firstChild.nextSibling;
                    while (next != node) {
                        prev = next;
                        next = next.nextSibling;
                    }
                    prev.nextSibling = node.nextSibling;
                    if (this.lastChild == node) {
                        this.lastChild = prev;
                    }
                }
                node.parentNode = null;
                return node;
            };
            Object.defineProperty(ParentNode.prototype, 'endLocator', {
                get: function () {
                    return this._endLocator;
                },
                set: function (endLocator) {
                    this._endLocator = {
                        lineNumber: endLocator.lineNumber,
                        columnNumber: endLocator.columnNumber
                    };
                }
            });
            function Document(locator) {
                ParentNode.call(this, locator);
                this.nodeType = NodeType.DOCUMENT;
            }
            Document.prototype = Object.create(ParentNode.prototype);
            Document.prototype.visit = function (treeParser) {
                treeParser.startDocument(this);
            };
            Document.prototype.revisit = function (treeParser) {
                treeParser.endDocument(this.endLocator);
            };
            function DocumentFragment() {
                ParentNode.call(this, new Locator());
                this.nodeType = NodeType.DOCUMENT_FRAGMENT;
            }
            DocumentFragment.prototype = Object.create(ParentNode.prototype);
            DocumentFragment.prototype.visit = function (treeParser) {
            };
            function Element(locator, uri, localName, qName, atts, prefixMappings) {
                ParentNode.call(this, locator);
                this.uri = uri;
                this.localName = localName;
                this.qName = qName;
                this.attributes = atts;
                this.prefixMappings = prefixMappings;
                this.nodeType = NodeType.ELEMENT;
            }
            Element.prototype = Object.create(ParentNode.prototype);
            Element.prototype.visit = function (treeParser) {
                if (this.prefixMappings) {
                    for (var key in prefixMappings) {
                        var mapping = prefixMappings[key];
                        treeParser.startPrefixMapping(mapping.getPrefix(), mapping.getUri(), this);
                    }
                }
                treeParser.startElement(this.uri, this.localName, this.qName, this.attributes, this);
            };
            Element.prototype.revisit = function (treeParser) {
                treeParser.endElement(this.uri, this.localName, this.qName, this.endLocator);
                if (this.prefixMappings) {
                    for (var key in prefixMappings) {
                        var mapping = prefixMappings[key];
                        treeParser.endPrefixMapping(mapping.getPrefix(), this.endLocator);
                    }
                }
            };
            function Characters(locator, data) {
                Node.call(this, locator);
                this.data = data;
                this.nodeType = NodeType.CHARACTERS;
            }
            Characters.prototype = Object.create(Node.prototype);
            Characters.prototype.visit = function (treeParser) {
                treeParser.characters(this.data, 0, this.data.length, this);
            };
            function IgnorableWhitespace(locator, data) {
                Node.call(this, locator);
                this.data = data;
                this.nodeType = NodeType.IGNORABLE_WHITESPACE;
            }
            IgnorableWhitespace.prototype = Object.create(Node.prototype);
            IgnorableWhitespace.prototype.visit = function (treeParser) {
                treeParser.ignorableWhitespace(this.data, 0, this.data.length, this);
            };
            function Comment(locator, data) {
                Node.call(this, locator);
                this.data = data;
                this.nodeType = NodeType.COMMENT;
            }
            Comment.prototype = Object.create(Node.prototype);
            Comment.prototype.visit = function (treeParser) {
                treeParser.comment(this.data, 0, this.data.length, this);
            };
            function CDATA(locator) {
                ParentNode.call(this, locator);
                this.nodeType = NodeType.CDATA;
            }
            CDATA.prototype = Object.create(ParentNode.prototype);
            CDATA.prototype.visit = function (treeParser) {
                treeParser.startCDATA(this);
            };
            CDATA.prototype.revisit = function (treeParser) {
                treeParser.endCDATA(this.endLocator);
            };
            function Entity(name) {
                ParentNode.call(this);
                this.name = name;
                this.nodeType = NodeType.ENTITY;
            }
            Entity.prototype = Object.create(ParentNode.prototype);
            Entity.prototype.visit = function (treeParser) {
                treeParser.startEntity(this.name, this);
            };
            Entity.prototype.revisit = function (treeParser) {
                treeParser.endEntity(this.name);
            };
            function SkippedEntity(name) {
                Node.call(this);
                this.name = name;
                this.nodeType = NodeType.SKIPPED_ENTITY;
            }
            SkippedEntity.prototype = Object.create(Node.prototype);
            SkippedEntity.prototype.visit = function (treeParser) {
                treeParser.skippedEntity(this.name, this);
            };
            function ProcessingInstruction(target, data) {
                Node.call(this);
                this.target = target;
                this.data = data;
            }
            ProcessingInstruction.prototype = Object.create(Node.prototype);
            ProcessingInstruction.prototype.visit = function (treeParser) {
                treeParser.processingInstruction(this.target, this.data, this);
            };
            ProcessingInstruction.prototype.getNodeType = function () {
                return NodeType.PROCESSING_INSTRUCTION;
            };
            function DTD(name, publicIdentifier, systemIdentifier) {
                ParentNode.call(this);
                this.name = name;
                this.publicIdentifier = publicIdentifier;
                this.systemIdentifier = systemIdentifier;
                this.nodeType = NodeType.DTD;
            }
            DTD.prototype = Object.create(ParentNode.prototype);
            DTD.prototype.visit = function (treeParser) {
                treeParser.startDTD(this.name, this.publicIdentifier, this.systemIdentifier, this);
            };
            DTD.prototype.revisit = function (treeParser) {
                treeParser.endDTD();
            };
        },
        { "../TreeBuilder": 6, "util": 20 }],
    11: [function (_dereq_, module, exports) {
            function TreeParser(contentHandler, lexicalHandler) {
                this.contentHandler;
                this.lexicalHandler;
                this.locatorDelegate;
                if (!contentHandler) {
                    throw new IllegalArgumentException("contentHandler was null.");
                }
                this.contentHandler = contentHandler;
                if (!lexicalHandler) {
                    this.lexicalHandler = new NullLexicalHandler();
                }
                else {
                    this.lexicalHandler = lexicalHandler;
                }
            }
            TreeParser.prototype.parse = function (node) {
                this.contentHandler.documentLocator = this;
                var current = node;
                var next;
                for (;;) {
                    current.visit(this);
                    if (next = current.firstChild) {
                        current = next;
                        continue;
                    }
                    for (;;) {
                        current.revisit(this);
                        if (current == node) {
                            return;
                        }
                        if (next = current.nextSibling) {
                            current = next;
                            break;
                        }
                        current = current.parentNode;
                    }
                }
            };
            TreeParser.prototype.characters = function (ch, start, length, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.characters(ch, start, length);
            };
            TreeParser.prototype.endDocument = function (locator) {
                this.locatorDelegate = locator;
                this.contentHandler.endDocument();
            };
            TreeParser.prototype.endElement = function (uri, localName, qName, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.endElement(uri, localName, qName);
            };
            TreeParser.prototype.endPrefixMapping = function (prefix, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.endPrefixMapping(prefix);
            };
            TreeParser.prototype.ignorableWhitespace = function (ch, start, length, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.ignorableWhitespace(ch, start, length);
            };
            TreeParser.prototype.processingInstruction = function (target, data, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.processingInstruction(target, data);
            };
            TreeParser.prototype.skippedEntity = function (name, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.skippedEntity(name);
            };
            TreeParser.prototype.startDocument = function (locator) {
                this.locatorDelegate = locator;
                this.contentHandler.startDocument();
            };
            TreeParser.prototype.startElement = function (uri, localName, qName, atts, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.startElement(uri, localName, qName, atts);
            };
            TreeParser.prototype.startPrefixMapping = function (prefix, uri, locator) {
                this.locatorDelegate = locator;
                this.contentHandler.startPrefixMapping(prefix, uri);
            };
            TreeParser.prototype.comment = function (ch, start, length, locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.comment(ch, start, length);
            };
            TreeParser.prototype.endCDATA = function (locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.endCDATA();
            };
            TreeParser.prototype.endDTD = function (locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.endDTD();
            };
            TreeParser.prototype.endEntity = function (name, locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.endEntity(name);
            };
            TreeParser.prototype.startCDATA = function (locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.startCDATA();
            };
            TreeParser.prototype.startDTD = function (name, publicId, systemId, locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.startDTD(name, publicId, systemId);
            };
            TreeParser.prototype.startEntity = function (name, locator) {
                this.locatorDelegate = locator;
                this.lexicalHandler.startEntity(name);
            };
            Object.defineProperty(TreeParser.prototype, 'columnNumber', {
                get: function () {
                    if (!this.locatorDelegate)
                        return -1;
                    else
                        return this.locatorDelegate.columnNumber;
                }
            });
            Object.defineProperty(TreeParser.prototype, 'lineNumber', {
                get: function () {
                    if (!this.locatorDelegate)
                        return -1;
                    else
                        return this.locatorDelegate.lineNumber;
                }
            });
            function NullLexicalHandler() {
            }
            NullLexicalHandler.prototype.comment = function () { };
            NullLexicalHandler.prototype.endCDATA = function () { };
            NullLexicalHandler.prototype.endDTD = function () { };
            NullLexicalHandler.prototype.endEntity = function () { };
            NullLexicalHandler.prototype.startCDATA = function () { };
            NullLexicalHandler.prototype.startDTD = function () { };
            NullLexicalHandler.prototype.startEntity = function () { };
        },
        {}],
    12: [function (_dereq_, module, exports) {
        },
        {}],
    13: [function (_dereq_, module, exports) {
            var util = _dereq_('util/');
            var pSlice = Array.prototype.slice;
            var hasOwn = Object.prototype.hasOwnProperty;
            assert.AssertionError = function AssertionError(options) {
                this.name = 'AssertionError';
                this.actual = options.actual;
                this.expected = options.expected;
                this.operator = options.operator;
                if (options.message) {
                    this.message = options.message;
                    this.generatedMessage = false;
                }
                else {
                    this.message = getMessage(this);
                    this.generatedMessage = true;
                }
                var stackStartFunction = options.stackStartFunction || fail;
                if (Error.captureStackTrace) {
                    Error.captureStackTrace(this, stackStartFunction);
                }
                else {
                    var err = new Error();
                    if (err.stack) {
                        var out = err.stack;
                        var fn_name = stackStartFunction.name;
                        var idx = out.indexOf('\n' + fn_name);
                        if (idx >= 0) {
                            var next_line = out.indexOf('\n', idx + 1);
                            out = out.substring(next_line + 1);
                        }
                        this.stack = out;
                    }
                }
            };
            util.inherits(assert.AssertionError, Error);
            function replacer(key, value) {
                if (util.isUndefined(value)) {
                    return '' + value;
                }
                if (util.isNumber(value) && (isNaN(value) || !isFinite(value))) {
                    return value.toString();
                }
                if (util.isFunction(value) || util.isRegExp(value)) {
                    return value.toString();
                }
                return value;
            }
            function truncate(s, n) {
                if (util.isString(s)) {
                    return s.length < n ? s : s.slice(0, n);
                }
                else {
                    return s;
                }
            }
            function getMessage(self) {
                return truncate(JSON.stringify(self.actual, replacer), 128) + ' ' +
                    self.operator + ' ' +
                    truncate(JSON.stringify(self.expected, replacer), 128);
            }
            function fail(actual, expected, message, operator, stackStartFunction) {
                throw new assert.AssertionError({
                    message: message,
                    actual: actual,
                    expected: expected,
                    operator: operator,
                    stackStartFunction: stackStartFunction
                });
            }
            assert.fail = fail;
            function ok(value, message) {
                if (!value)
                    fail(value, true, message, '==', assert.ok);
            }
            assert.ok = ok;
            assert.equal = function equal(actual, expected, message) {
                if (actual != expected)
                    fail(actual, expected, message, '==', assert.equal);
            };
            assert.notEqual = function notEqual(actual, expected, message) {
                if (actual == expected) {
                    fail(actual, expected, message, '!=', assert.notEqual);
                }
            };
            assert.deepEqual = function deepEqual(actual, expected, message) {
                if (!_deepEqual(actual, expected)) {
                    fail(actual, expected, message, 'deepEqual', assert.deepEqual);
                }
            };
            function _deepEqual(actual, expected) {
                if (actual === expected) {
                    return true;
                }
                else if (util.isBuffer(actual) && util.isBuffer(expected)) {
                    if (actual.length != expected.length)
                        return false;
                    for (var i = 0; i < actual.length; i++) {
                        if (actual[i] !== expected[i])
                            return false;
                    }
                    return true;
                }
                else if (util.isDate(actual) && util.isDate(expected)) {
                    return actual.getTime() === expected.getTime();
                }
                else if (util.isRegExp(actual) && util.isRegExp(expected)) {
                    return actual.source === expected.source &&
                        actual.global === expected.global &&
                        actual.multiline === expected.multiline &&
                        actual.lastIndex === expected.lastIndex &&
                        actual.ignoreCase === expected.ignoreCase;
                }
                else if (!util.isObject(actual) && !util.isObject(expected)) {
                    return actual == expected;
                }
                else {
                    return objEquiv(actual, expected);
                }
            }
            function isArguments(object) {
                return Object.prototype.toString.call(object) == '[object Arguments]';
            }
            function objEquiv(a, b) {
                if (util.isNullOrUndefined(a) || util.isNullOrUndefined(b))
                    return false;
                if (a.prototype !== b.prototype)
                    return false;
                if (isArguments(a)) {
                    if (!isArguments(b)) {
                        return false;
                    }
                    a = pSlice.call(a);
                    b = pSlice.call(b);
                    return _deepEqual(a, b);
                }
                try {
                    var ka = objectKeys(a), kb = objectKeys(b), key, i;
                }
                catch (e) { //happens when one is a string literal and the other isn't
                    return false;
                }
                if (ka.length != kb.length)
                    return false;
                ka.sort();
                kb.sort();
                for (i = ka.length - 1; i >= 0; i--) {
                    if (ka[i] != kb[i])
                        return false;
                }
                for (i = ka.length - 1; i >= 0; i--) {
                    key = ka[i];
                    if (!_deepEqual(a[key], b[key]))
                        return false;
                }
                return true;
            }
            assert.notDeepEqual = function notDeepEqual(actual, expected, message) {
                if (_deepEqual(actual, expected)) {
                    fail(actual, expected, message, 'notDeepEqual', assert.notDeepEqual);
                }
            };
            assert.strictEqual = function strictEqual(actual, expected, message) {
                if (actual !== expected) {
                    fail(actual, expected, message, '===', assert.strictEqual);
                }
            };
            assert.notStrictEqual = function notStrictEqual(actual, expected, message) {
                if (actual === expected) {
                    fail(actual, expected, message, '!==', assert.notStrictEqual);
                }
            };
            function expectedException(actual, expected) {
                if (!actual || !expected) {
                    return false;
                }
                if (Object.prototype.toString.call(expected) == '[object RegExp]') {
                    return expected.test(actual);
                }
                else if (actual instanceof expected) {
                    return true;
                }
                else if (expected.call({}, actual) === true) {
                    return true;
                }
                return false;
            }
            function _throws(shouldThrow, block, expected, message) {
                var actual;
                if (util.isString(expected)) {
                    message = expected;
                    expected = null;
                }
                try {
                    block();
                }
                catch (e) {
                    actual = e;
                }
                message = (expected && expected.name ? ' (' + expected.name + ').' : '.') +
                    (message ? ' ' + message : '.');
                if (shouldThrow && !actual) {
                    fail(actual, expected, 'Missing expected exception' + message);
                }
                if (!shouldThrow && expectedException(actual, expected)) {
                    fail(actual, expected, 'Got unwanted exception' + message);
                }
                if ((shouldThrow && actual && expected &&
                    !expectedException(actual, expected)) || (!shouldThrow && actual)) {
                    throw actual;
                }
            }
            assert.throws = function (block, /*optional*/ error, /*optional*/ message) {
                _throws.apply(this, [true].concat(pSlice.call(arguments)));
            };
            assert.doesNotThrow = function (block, /*optional*/ message) {
                _throws.apply(this, [false].concat(pSlice.call(arguments)));
            };
            assert.ifError = function (err) { if (err) {
                throw err;
            } };
            var objectKeys = Object.keys || function (obj) {
                var keys = [];
                for (var key in obj) {
                    if (hasOwn.call(obj, key))
                        keys.push(key);
                }
                return keys;
            };
        },
        { "util/": 15 }],
    14: [function (_dereq_, module, exports) {
        },
        {}],
    15: [function (_dereq_, module, exports) {
            (function (process, global) {
                var formatRegExp = /%[sdj%]/g;
                var debugs = {};
                var debugEnviron;
                function inspect(obj, opts) {
                    var ctx = {
                        seen: [],
                        stylize: stylizeNoColor
                    };
                    if (arguments.length >= 3)
                        ctx.depth = arguments[2];
                    if (arguments.length >= 4)
                        ctx.colors = arguments[3];
                    if (isBoolean(opts)) {
                        ctx.showHidden = opts;
                    }
                    else if (opts) {
                        exports._extend(ctx, opts);
                    }
                    if (isUndefined(ctx.showHidden))
                        ctx.showHidden = false;
                    if (isUndefined(ctx.depth))
                        ctx.depth = 2;
                    if (isUndefined(ctx.colors))
                        ctx.colors = false;
                    if (isUndefined(ctx.customInspect))
                        ctx.customInspect = true;
                    if (ctx.colors)
                        ctx.stylize = stylizeWithColor;
                    return formatValue(ctx, obj, ctx.depth);
                }
                inspect.colors = {
                    'bold': [1, 22],
                    'italic': [3, 23],
                    'underline': [4, 24],
                    'inverse': [7, 27],
                    'white': [37, 39],
                    'grey': [90, 39],
                    'black': [30, 39],
                    'blue': [34, 39],
                    'cyan': [36, 39],
                    'green': [32, 39],
                    'magenta': [35, 39],
                    'red': [31, 39],
                    'yellow': [33, 39]
                };
                inspect.styles = {
                    'special': 'cyan',
                    'number': 'yellow',
                    'boolean': 'yellow',
                    'undefined': 'grey',
                    'null': 'bold',
                    'string': 'green',
                    'date': 'magenta',
                    'regexp': 'red'
                };
                function stylizeWithColor(str, styleType) {
                    var style = inspect.styles[styleType];
                    if (style) {
                        return '\u001b[' + inspect.colors[style][0] + 'm' + str +
                            '\u001b[' + inspect.colors[style][1] + 'm';
                    }
                    else {
                        return str;
                    }
                }
                function stylizeNoColor(str, styleType) {
                    return str;
                }
                function arrayToHash(array) {
                    var hash = {};
                    array.forEach(function (val, idx) {
                        hash[val] = true;
                    });
                    return hash;
                }
                function formatValue(ctx, value, recurseTimes) {
                    if (ctx.customInspect &&
                        value &&
                        isFunction(value.inspect) &&
                        value.inspect !== exports.inspect &&
                        !(value.constructor && value.constructor.prototype === value)) {
                        var ret = value.inspect(recurseTimes, ctx);
                        if (!isString(ret)) {
                            ret = formatValue(ctx, ret, recurseTimes);
                        }
                        return ret;
                    }
                    var primitive = formatPrimitive(ctx, value);
                    if (primitive) {
                        return primitive;
                    }
                    var keys = Object.keys(value);
                    var visibleKeys = arrayToHash(keys);
                    if (ctx.showHidden) {
                        keys = Object.getOwnPropertyNames(value);
                    }
                    if (isError(value)
                        && (keys.indexOf('message') >= 0 || keys.indexOf('description') >= 0)) {
                        return formatError(value);
                    }
                    if (keys.length === 0) {
                        if (isFunction(value)) {
                            var name = value.name ? ': ' + value.name : '';
                            return ctx.stylize('[Function' + name + ']', 'special');
                        }
                        if (isRegExp(value)) {
                            return ctx.stylize(RegExp.prototype.toString.call(value), 'regexp');
                        }
                        if (isDate(value)) {
                            return ctx.stylize(Date.prototype.toString.call(value), 'date');
                        }
                        if (isError(value)) {
                            return formatError(value);
                        }
                    }
                    var base = '', array = false, braces = ['{', '}'];
                    if (isArray(value)) {
                        array = true;
                        braces = ['[', ']'];
                    }
                    if (isFunction(value)) {
                        var n = value.name ? ': ' + value.name : '';
                        base = ' [Function' + n + ']';
                    }
                    if (isRegExp(value)) {
                        base = ' ' + RegExp.prototype.toString.call(value);
                    }
                    if (isDate(value)) {
                        base = ' ' + Date.prototype.toUTCString.call(value);
                    }
                    if (isError(value)) {
                        base = ' ' + formatError(value);
                    }
                    if (keys.length === 0 && (!array || value.length == 0)) {
                        return braces[0] + base + braces[1];
                    }
                    if (recurseTimes < 0) {
                        if (isRegExp(value)) {
                            return ctx.stylize(RegExp.prototype.toString.call(value), 'regexp');
                        }
                        else {
                            return ctx.stylize('[Object]', 'special');
                        }
                    }
                    ctx.seen.push(value);
                    var output;
                    if (array) {
                        output = formatArray(ctx, value, recurseTimes, visibleKeys, keys);
                    }
                    else {
                        output = keys.map(function (key) {
                            return formatProperty(ctx, value, recurseTimes, visibleKeys, key, array);
                        });
                    }
                    ctx.seen.pop();
                    return reduceToSingleString(output, base, braces);
                }
                function formatPrimitive(ctx, value) {
                    if (isUndefined(value))
                        return ctx.stylize('undefined', 'undefined');
                    if (isString(value)) {
                        var simple = '\'' + JSON.stringify(value).replace(/^"|"$/g, '')
                            .replace(/'/g, "\\'")
                            .replace(/\\"/g, '"') + '\'';
                        return ctx.stylize(simple, 'string');
                    }
                    if (isNumber(value))
                        return ctx.stylize('' + value, 'number');
                    if (isBoolean(value))
                        return ctx.stylize('' + value, 'boolean');
                    if (isNull(value))
                        return ctx.stylize('null', 'null');
                }
                function formatError(value) {
                    return '[' + Error.prototype.toString.call(value) + ']';
                }
                function formatArray(ctx, value, recurseTimes, visibleKeys, keys) {
                    var output = [];
                    for (var i = 0, l = value.length; i < l; ++i) {
                        if (hasOwnProperty(value, String(i))) {
                            output.push(formatProperty(ctx, value, recurseTimes, visibleKeys, String(i), true));
                        }
                        else {
                            output.push('');
                        }
                    }
                    keys.forEach(function (key) {
                        if (!key.match(/^\d+$/)) {
                            output.push(formatProperty(ctx, value, recurseTimes, visibleKeys, key, true));
                        }
                    });
                    return output;
                }
                function formatProperty(ctx, value, recurseTimes, visibleKeys, key, array) {
                    var name, str, desc;
                    desc = Object.getOwnPropertyDescriptor(value, key) || { value: value[key] };
                    if (desc.get) {
                        if (desc.set) {
                            str = ctx.stylize('[Getter/Setter]', 'special');
                        }
                        else {
                            str = ctx.stylize('[Getter]', 'special');
                        }
                    }
                    else {
                        if (desc.set) {
                            str = ctx.stylize('[Setter]', 'special');
                        }
                    }
                    if (!hasOwnProperty(visibleKeys, key)) {
                        name = '[' + key + ']';
                    }
                    if (!str) {
                        if (ctx.seen.indexOf(desc.value) < 0) {
                            if (isNull(recurseTimes)) {
                                str = formatValue(ctx, desc.value, null);
                            }
                            else {
                                str = formatValue(ctx, desc.value, recurseTimes - 1);
                            }
                            if (str.indexOf('\n') > -1) {
                                if (array) {
                                    str = str.split('\n').map(function (line) {
                                        return '  ' + line;
                                    }).join('\n').substr(2);
                                }
                                else {
                                    str = '\n' + str.split('\n').map(function (line) {
                                        return '   ' + line;
                                    }).join('\n');
                                }
                            }
                        }
                        else {
                            str = ctx.stylize('[Circular]', 'special');
                        }
                    }
                    if (isUndefined(name)) {
                        if (array && key.match(/^\d+$/)) {
                            return str;
                        }
                        name = JSON.stringify('' + key);
                        if (name.match(/^"([a-zA-Z_][a-zA-Z_0-9]*)"$/)) {
                            name = name.substr(1, name.length - 2);
                            name = ctx.stylize(name, 'name');
                        }
                        else {
                            name = name.replace(/'/g, "\\'")
                                .replace(/\\"/g, '"')
                                .replace(/(^"|"$)/g, "'");
                            name = ctx.stylize(name, 'string');
                        }
                    }
                    return name + ': ' + str;
                }
                function reduceToSingleString(output, base, braces) {
                    var numLinesEst = 0;
                    var length = output.reduce(function (prev, cur) {
                        numLinesEst++;
                        if (cur.indexOf('\n') >= 0)
                            numLinesEst++;
                        return prev + cur.replace(/\u001b\[\d\d?m/g, '').length + 1;
                    }, 0);
                    if (length > 60) {
                        return braces[0] +
                            (base === '' ? '' : base + '\n ') +
                            ' ' +
                            output.join(',\n  ') +
                            ' ' +
                            braces[1];
                    }
                    return braces[0] + base + ' ' + output.join(', ') + ' ' + braces[1];
                }
                function isArray(ar) {
                    return Array.isArray(ar);
                }
                function isBoolean(arg) {
                    return typeof arg === 'boolean';
                }
                function isNull(arg) {
                    return arg === null;
                }
                function isNullOrUndefined(arg) {
                    return arg == null;
                }
                function isNumber(arg) {
                    return typeof arg === 'number';
                }
                function isString(arg) {
                    return typeof arg === 'string';
                }
                function isSymbol(arg) {
                    return typeof arg === 'symbol';
                }
                function isUndefined(arg) {
                    return arg === void 0;
                }
                function isRegExp(re) {
                    return isObject(re) && objectToString(re) === '[object RegExp]';
                }
                function isObject(arg) {
                    return typeof arg === 'object' && arg !== null;
                }
                function isDate(d) {
                    return isObject(d) && objectToString(d) === '[object Date]';
                }
                function isError(e) {
                    return isObject(e) &&
                        (objectToString(e) === '[object Error]' || e instanceof Error);
                }
                function isFunction(arg) {
                    return typeof arg === 'function';
                }
                function isPrimitive(arg) {
                    return arg === null ||
                        typeof arg === 'boolean' ||
                        typeof arg === 'number' ||
                        typeof arg === 'string' ||
                        typeof arg === 'symbol' || // ES6 symbol
                        typeof arg === 'undefined';
                }
                function objectToString(o) {
                    return Object.prototype.toString.call(o);
                }
                function pad(n) {
                    return n < 10 ? '0' + n.toString(10) : n.toString(10);
                }
                var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep',
                    'Oct', 'Nov', 'Dec'];
                function timestamp() {
                    var d = new Date();
                    var time = [pad(d.getHours()),
                        pad(d.getMinutes()),
                        pad(d.getSeconds())].join(':');
                    return [d.getDate(), months[d.getMonth()], time].join(' ');
                }
                function hasOwnProperty(obj, prop) {
                    return Object.prototype.hasOwnProperty.call(obj, prop);
                }
            }).call(this, _dereq_("/usr/local/lib/node_modules/browserify/node_modules/insert-module-globals/node_modules/process/browser.js"), typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : {});
        },
        { "./support/isBuffer": 14, "/usr/local/lib/node_modules/browserify/node_modules/insert-module-globals/node_modules/process/browser.js": 18, "inherits": 17 }],
    16: [function (_dereq_, module, exports) {
            function EventEmitter() {
                this._events = this._events || {};
                this._maxListeners = this._maxListeners || undefined;
            }
            EventEmitter.EventEmitter = EventEmitter;
            EventEmitter.prototype._events = undefined;
            EventEmitter.prototype._maxListeners = undefined;
            EventEmitter.defaultMaxListeners = 10;
            EventEmitter.prototype.setMaxListeners = function (n) {
                if (!isNumber(n) || n < 0 || isNaN(n))
                    throw TypeError('n must be a positive number');
                this._maxListeners = n;
                return this;
            };
            EventEmitter.prototype.emit = function (type) {
                var er, handler, len, args, i, listeners;
                if (!this._events)
                    this._events = {};
                if (type === 'error') {
                    if (!this._events.error ||
                        (isObject(this._events.error) && !this._events.error.length)) {
                        er = arguments[1];
                        if (er instanceof Error) {
                            throw er; // Unhandled 'error' event
                        }
                        else {
                            throw TypeError('Uncaught, unspecified "error" event.');
                        }
                        return false;
                    }
                }
                handler = this._events[type];
                if (isUndefined(handler))
                    return false;
                if (isFunction(handler)) {
                    switch (arguments.length) {
                        case 1:
                            handler.call(this);
                            break;
                        case 2:
                            handler.call(this, arguments[1]);
                            break;
                        case 3:
                            handler.call(this, arguments[1], arguments[2]);
                            break;
                        default:
                            len = arguments.length;
                            args = new Array(len - 1);
                            for (i = 1; i < len; i++)
                                args[i - 1] = arguments[i];
                            handler.apply(this, args);
                    }
                }
                else if (isObject(handler)) {
                    len = arguments.length;
                    args = new Array(len - 1);
                    for (i = 1; i < len; i++)
                        args[i - 1] = arguments[i];
                    listeners = handler.slice();
                    len = listeners.length;
                    for (i = 0; i < len; i++)
                        listeners[i].apply(this, args);
                }
                return true;
            };
            EventEmitter.prototype.addListener = function (type, listener) {
                var m;
                if (!isFunction(listener))
                    throw TypeError('listener must be a function');
                if (!this._events)
                    this._events = {};
                if (this._events.newListener)
                    this.emit('newListener', type, isFunction(listener.listener) ?
                        listener.listener : listener);
                if (!this._events[type])
                    this._events[type] = listener;
                else if (isObject(this._events[type]))
                    this._events[type].push(listener);
                else
                    this._events[type] = [this._events[type], listener];
                if (isObject(this._events[type]) && !this._events[type].warned) {
                    var m;
                    if (!isUndefined(this._maxListeners)) {
                        m = this._maxListeners;
                    }
                    else {
                        m = EventEmitter.defaultMaxListeners;
                    }
                    if (m && m > 0 && this._events[type].length > m) {
                        this._events[type].warned = true;
                        console.error('(node) warning: possible EventEmitter memory ' +
                            'leak detected. %d listeners added. ' +
                            'Use emitter.setMaxListeners() to increase limit.', this._events[type].length);
                        console.trace();
                    }
                }
                return this;
            };
            EventEmitter.prototype.on = EventEmitter.prototype.addListener;
            EventEmitter.prototype.once = function (type, listener) {
                if (!isFunction(listener))
                    throw TypeError('listener must be a function');
                var fired = false;
                function g() {
                    this.removeListener(type, g);
                    if (!fired) {
                        fired = true;
                        listener.apply(this, arguments);
                    }
                }
                g.listener = listener;
                this.on(type, g);
                return this;
            };
            EventEmitter.prototype.removeListener = function (type, listener) {
                var list, position, length, i;
                if (!isFunction(listener))
                    throw TypeError('listener must be a function');
                if (!this._events || !this._events[type])
                    return this;
                list = this._events[type];
                length = list.length;
                position = -1;
                if (list === listener ||
                    (isFunction(list.listener) && list.listener === listener)) {
                    delete this._events[type];
                    if (this._events.removeListener)
                        this.emit('removeListener', type, listener);
                }
                else if (isObject(list)) {
                    for (i = length; i-- > 0;) {
                        if (list[i] === listener ||
                            (list[i].listener && list[i].listener === listener)) {
                            position = i;
                            break;
                        }
                    }
                    if (position < 0)
                        return this;
                    if (list.length === 1) {
                        list.length = 0;
                        delete this._events[type];
                    }
                    else {
                        list.splice(position, 1);
                    }
                    if (this._events.removeListener)
                        this.emit('removeListener', type, listener);
                }
                return this;
            };
            EventEmitter.prototype.removeAllListeners = function (type) {
                var key, listeners;
                if (!this._events)
                    return this;
                if (!this._events.removeListener) {
                    if (arguments.length === 0)
                        this._events = {};
                    else if (this._events[type])
                        delete this._events[type];
                    return this;
                }
                if (arguments.length === 0) {
                    for (key in this._events) {
                        if (key === 'removeListener')
                            continue;
                        this.removeAllListeners(key);
                    }
                    this.removeAllListeners('removeListener');
                    this._events = {};
                    return this;
                }
                listeners = this._events[type];
                if (isFunction(listeners)) {
                    this.removeListener(type, listeners);
                }
                else {
                    while (listeners.length)
                        this.removeListener(type, listeners[listeners.length - 1]);
                }
                delete this._events[type];
                return this;
            };
            EventEmitter.prototype.listeners = function (type) {
                var ret;
                if (!this._events || !this._events[type])
                    ret = [];
                else if (isFunction(this._events[type]))
                    ret = [this._events[type]];
                else
                    ret = this._events[type].slice();
                return ret;
            };
            EventEmitter.listenerCount = function (emitter, type) {
                var ret;
                if (!emitter._events || !emitter._events[type])
                    ret = 0;
                else if (isFunction(emitter._events[type]))
                    ret = 1;
                else
                    ret = emitter._events[type].length;
                return ret;
            };
            function isFunction(arg) {
                return typeof arg === 'function';
            }
            function isNumber(arg) {
                return typeof arg === 'number';
            }
            function isObject(arg) {
                return typeof arg === 'object' && arg !== null;
            }
            function isUndefined(arg) {
                return arg === void 0;
            }
        },
        {}],
    17: [function (_dereq_, module, exports) {
            if (typeof Object.create === 'function') {
            }
            else {
            }
        },
        {}],
    18: [function (_dereq_, module, exports) {
            var process = {};
            process.nextTick = (function () {
                var canSetImmediate = typeof window !== 'undefined'
                    && window.setImmediate;
                var canPost = typeof window !== 'undefined'
                    && window.postMessage && window.addEventListener;
                if (canSetImmediate) {
                    return function (f) { return window.setImmediate(f); };
                }
                if (canPost) {
                    var queue = [];
                    window.addEventListener('message', function (ev) {
                        var source = ev.source;
                        if ((source === window || source === null) && ev.data === 'process-tick') {
                            ev.stopPropagation();
                            if (queue.length > 0) {
                                var fn = queue.shift();
                                fn();
                            }
                        }
                    }, true);
                    return function nextTick(fn) {
                        queue.push(fn);
                        window.postMessage('process-tick', '*');
                    };
                }
                return function nextTick(fn) {
                    setTimeout(fn, 0);
                };
            })();
            process.title = 'browser';
            process.browser = true;
            process.env = {};
            process.argv = [];
            function noop() { }
            process.on = noop;
            process.once = noop;
            process.off = noop;
            process.emit = noop;
            process.binding = function (name) {
                throw new Error('process.binding is not supported');
            };
            process.cwd = function () { return '/'; };
            process.chdir = function (dir) {
                throw new Error('process.chdir is not supported');
            };
        },
        {}],
    19: [function (_dereq_, module, exports) {
        },
        {}],
    20: [function (_dereq_, module, exports) {
        },
        { "./support/isBuffer": 19, "/usr/local/lib/node_modules/browserify/node_modules/insert-module-globals/node_modules/process/browser.js": 18, "inherits": 17 }]
}, {}, [9])(9);
export { Worker };
