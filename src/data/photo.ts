// 5月7日の給食の写真（カレーライス、マカロニサラダ、みそ汁、オレンジ）。絵で描いた画像をデータURLで持つ。

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
<defs><radialGradient id="t" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#e9d8bf"/><stop offset="1" stop-color="#c9ab84"/></radialGradient></defs>
<rect width="800" height="560" fill="url(#t)"/>
<rect x="40" y="40" width="720" height="480" rx="28" fill="#f6efe2" stroke="#d8c6a8" stroke-width="4"/>
<ellipse cx="300" cy="300" rx="210" ry="170" fill="#fff" stroke="#e5ddd0" stroke-width="6"/>
<ellipse cx="250" cy="300" rx="120" ry="110" fill="#fbf8f0"/>
<path d="M300 170 C430 175 470 260 455 330 C440 410 360 440 300 430 C330 380 320 300 300 170Z" fill="#b5651d"/>
<circle cx="380" cy="270" r="18" fill="#e7a33a"/><circle cx="410" cy="340" r="16" fill="#e98b2a"/><circle cx="360" cy="380" r="15" fill="#f0d27a"/>
<circle cx="345" cy="310" r="14" fill="#7a4a24"/><circle cx="420" cy="300" r="12" fill="#7a4a24"/>
<ellipse cx="610" cy="190" rx="110" ry="80" fill="#fff" stroke="#e5ddd0" stroke-width="5"/>
<ellipse cx="610" cy="190" rx="80" ry="55" fill="#f7efc9"/>
<path d="M560 180 q15 -20 30 0 M600 200 q15 -20 30 0 M620 170 q15 -20 30 0" stroke="#e6c35c" stroke-width="10" fill="none" stroke-linecap="round"/>
<circle cx="585" cy="205" r="6" fill="#7bb661"/><circle cx="640" cy="200" r="6" fill="#e07a3b"/>
<ellipse cx="610" cy="390" rx="95" ry="85" fill="#8a3b22"/>
<ellipse cx="610" cy="380" rx="75" ry="60" fill="#c98b4a"/>
<rect x="580" y="365" width="22" height="8" rx="3" fill="#f3f0e6"/><path d="M620 380 q20 -10 30 6" stroke="#2f5d33" stroke-width="7" fill="none"/>
<path d="M700 470 a40 40 0 1 1 -1 0Z" fill="#f29b2e"/><path d="M700 470 l0 -38 M700 470 l30 -24 M700 470 l36 8" stroke="#f9c86b" stroke-width="4"/>
</svg>`;

export const MEAL_PHOTO = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
