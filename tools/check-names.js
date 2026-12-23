/* Undefinierte Namen in app/js finden: Sie fallen sonst erst auf, wenn genau diese Stelle läuft.
   Aufruf: node tools/check-names.js – nutzt den in Node enthaltenen Parser (acorn), keine Installation nötig. */
"use strict";
const fs = require("fs"), path = require("path");
if (!process.execArgv.includes("--expose-internals")) {
  process.exit(require("child_process").spawnSync(process.execPath, ["--expose-internals", "--no-warnings", __filename], { stdio: "inherit" }).status || 0);
}
const acorn = require("internal/deps/acorn/acorn/dist/acorn");
let fehler = 0;
const G=new Set("Boolean WeakSet window document location history navigator localStorage sessionStorage console setTimeout clearTimeout requestAnimationFrame cancelAnimationFrame fetch URL Blob Image Intl Math Object Array Set Map WeakMap Number String Date JSON Promise isFinite isNaN parseFloat parseInt CSS Event CustomEvent getComputedStyle matchMedia performance undefined Infinity NaN Error XMLSerializer DOMParser ResizeObserver IntersectionObserver MutationObserver Uint8Array Float32Array Float64Array Int16Array Uint16Array Int32Array ArrayBuffer DataView encodeURIComponent decodeURIComponent URLSearchParams Symbol RegExp HTMLElement atob btoa structuredClone arguments Path2D setInterval clearInterval TextDecoder caches self clients TypeError RangeError addEventListener SVGElement Element Node screen File BigInt globalThis queueMicrotask".split(" "));
const dir = path.join(__dirname, "..", "app", "js");
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith(".js"))){
 const ast=acorn.parse(fs.readFileSync(path.join(dir,f),"utf8"),{ecmaVersion:"latest",locations:true});
 const names=(p,o)=>{if(!p)return;if(p.type==="Identifier")o.add(p.name);else if(p.type==="ObjectPattern")p.properties.forEach(x=>names(x.value||x.argument,o));else if(p.type==="ArrayPattern")p.elements.forEach(x=>names(x,o));else if(p.type==="AssignmentPattern")names(p.left,o);else if(p.type==="RestElement")names(p.argument,o)};
 // Deklarationen eines Blocks (var/function vereinfacht wie let)
 const dekl=(b)=>{const o=new Set();for(const s of b){if(s.type==="VariableDeclaration")s.declarations.forEach(d=>names(d.id,o));if((s.type==="FunctionDeclaration"||s.type==="ClassDeclaration"))o.add(s.id.name)}return o};
 const geh=(n,sc)=>{if(!n||typeof n!=="object")return;if(Array.isArray(n)){n.forEach(x=>geh(x,sc));return}if(!n.type)return;
  const hat=(x)=>G.has(x)||sc.some(s=>s.has(x));
  switch(n.type){
   case"Identifier":if(!hat(n.name)){fehler++;console.log(`${f}:${n.loc.start.line} nicht definiert: ${n.name}`)}return;
   case"Program":case"BlockStatement":case"StaticBlock":geh(n.body,[...sc,dekl(n.body)]);return;
   case"FunctionDeclaration":case"FunctionExpression":case"ArrowFunctionExpression":{const o=new Set();if(n.id)o.add(n.id.name);n.params.forEach(p=>names(p,o));const s=[...sc,o];n.params.forEach(p=>muster(p,s));geh(n.body,s);return}
   case"ForStatement":{const o=n.init&&n.init.type==="VariableDeclaration"?dekl([n.init]):new Set();const s=[...sc,o];geh(n.init,s);geh(n.test,s);geh(n.update,s);geh(n.body,s);return}
   case"ForOfStatement":case"ForInStatement":{const o=n.left.type==="VariableDeclaration"?dekl([n.left]):new Set();const s=[...sc,o];geh(n.right,s);geh(n.body,s);return}
   case"SwitchStatement":{geh(n.discriminant,sc);const s=[...sc,dekl(n.cases.flatMap(c=>c.consequent))];n.cases.forEach(c=>{geh(c.test,s);geh(c.consequent,s)});return}
   case"CatchClause":{const o=new Set();names(n.param,o);geh(n.body,[...sc,o]);return}
   case"VariableDeclarator":muster(n.id,sc);geh(n.init,sc);return;
   case"MemberExpression":geh(n.object,sc);if(n.computed)geh(n.property,sc);return;
   case"Property":case"MethodDefinition":case"PropertyDefinition":if(n.computed)geh(n.key,sc);geh(n.value,sc);return;
   case"LabeledStatement":geh(n.body,sc);return;case"BreakStatement":case"ContinueStatement":return;
   default:for(const k of Object.keys(n))if(k!=="loc"&&k!=="type")geh(n[k],sc)}};
 const muster=(p,s)=>{if(!p)return;if(p.type==="AssignmentPattern"){muster(p.left,s);geh(p.right,s)}else if(p.type==="ObjectPattern")p.properties.forEach(x=>{if(x.computed)geh(x.key,s);muster(x.value||x.argument,s)});else if(p.type==="ArrayPattern")p.elements.forEach(x=>muster(x,s))};
 geh(ast,[]);
}
console.log(fehler ? `${fehler} Fehler` : "ok: alle Namen definiert");
process.exit(fehler ? 1 : 0);
