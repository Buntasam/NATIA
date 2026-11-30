// Style des encadrés dans les pages exportées (HTML, PDF, partage protégé), sans les
// variables de l'application.
export const CALLOUT_CSS =
  ".callout{border-left:4px solid #3b82f6;background:rgba(59,130,246,.09);border-radius:6px;padding:8px 14px;margin:12px 0}" +
  ".callout>:first-child{margin-top:0}.callout>:last-child{margin-bottom:0}" +
  ".callout[data-callout=tip]{border-color:#16a34a;background:rgba(22,163,74,.09)}" +
  ".callout[data-callout=warning]{border-color:#d97706;background:rgba(217,119,6,.10)}" +
  ".callout[data-callout=danger]{border-color:#dc2626;background:rgba(220,38,38,.09)}";
