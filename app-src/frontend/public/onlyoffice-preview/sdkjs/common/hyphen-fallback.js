// The compact embedded preview omits optional hyphenation dictionaries/WASM.
// Keep read-only layout functional when an SDK build requests that bridge.
window.AscFonts = window.AscFonts || {};
window.AscFonts.Hyphen_LoadDictionary ||= () => false;
window.AscFonts.Hyphen_CheckDictionary ||= () => false;
window.AscFonts.Hyphen_Word ||= () => [];
window.AscFonts.Hyphen_Destroy ||= () => {};
window.AscFonts.qmf ||= () => false;
window.AscFonts.pmf ||= () => false;
window.AscFonts.rmf ||= () => [];
