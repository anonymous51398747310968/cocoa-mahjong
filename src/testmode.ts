// 動作確認用の速い進行。ブラウザの自動操作(scripts/)だけが、ページを開く前に window.__fastTest = true を置く。
// 画面からは入れない。演出の待ち(間、3Dの動き、章の切り替えの幕)をなくし、文と問題の流れだけを速く確かめる。
// 続きからの舞台づくり(restore)は、ふだんと同じに動く。
export const fastTest = (): boolean => (window as unknown as { __fastTest?: boolean }).__fastTest === true;
