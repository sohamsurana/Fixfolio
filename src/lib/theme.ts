export const themes = ["light", "dark", "system"] as const;
export type Theme = (typeof themes)[number];

export const themeKey = "theme";
/** Its detail is the new choice. Without one, the current choice is applied again. */
export const themeEvent = "themechange";

/**
 * Runs in <head>, before anything is painted, so a dark page never flashes white.
 * It stays in charge afterwards: it listens for a new choice here or in another
 * tab, and for the device switching between day and night.
 */
export const themeScript = `(function(){
var root=document.documentElement,night=matchMedia("(prefers-color-scheme: dark)"),choice=read();
function read(){try{var saved=localStorage.getItem("${themeKey}");return saved==="light"||saved==="dark"?saved:"system"}catch(e){return "system"}}
function apply(){
var dark=choice==="dark"||(choice==="system"&&night.matches),bar=document.querySelector('meta[name="theme-color"]');
root.setAttribute("data-theme-changing","");
root.setAttribute("data-theme",dark?"dark":"light");
root.setAttribute("data-theme-choice",choice);
if(!bar){bar=document.createElement("meta");bar.name="theme-color";document.head.appendChild(bar)}
bar.content=dark?"#0b1120":"#f8fafc";
getComputedStyle(root).opacity;
requestAnimationFrame(function(){root.removeAttribute("data-theme-changing")});
}
apply();
night.addEventListener("change",apply);
addEventListener("storage",function(){choice=read();apply()});
addEventListener("${themeEvent}",function(e){if(e.detail)choice=e.detail;apply()});
})()`;
