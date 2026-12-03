const glyphs = {scroll:0, doc:1, pencil:2, searchPx:3, chat:4, mail:5, hourglass:6, warn:7, people:8, ghost:9, link:10};
export function forumGlyph(name, requested = 16) {
  const size = requested > 16 ? 32 : 16;
  const index = glyphs[name];
  return `<i aria-hidden="true" class="bbs-glyph" style="--size:${size}px;--offset:${-index*size}px"></i>`;
}

export function boardIndex(boards, selected, folded = false) {
  return `<section class="forum-window" aria-labelledby="fboards">
    <div class="forum-strip">${forumGlyph('scroll')}<h3 id="fboards">Board index</h3>
      <button class="b s forum-fold" id="ffold" type="button" aria-expanded="${!folded}" aria-controls="fbody">${folded ? 'Show' : 'Hide'}</button></div>
    <div id="fbody"${folded ? ' hidden' : ''}>
    <table class="bbs-directory"><thead><tr><th>Forum</th><th>Topics</th><th>Posts</th><th>Last post</th></tr></thead>
    <tbody id="ftg">${boards.map(([k,label,color,,desc],i) => `<tr>
      <td><button class="forum-board" data-t="${k}" aria-pressed="${selected === k}">
        <span class="bbs-board-art" aria-hidden="true" style="--icon:${i};--tint:${color}"></span>
        <span><b>${label}</b><small>${desc}</small></span></button></td>
      <td data-board-count="${k}">—</td><td data-board-posts="${k}">—</td><td data-board-last="${k}">—</td>
    </tr>`).join('')}</tbody></table></div></section>`;
}

// One-tap board switcher that sits right above the thread list, so nobody has to scroll back to the index.
export function boardChips(boards, selected) {
  return `<div class="forum-chips" role="group" aria-label="Boards">
    <button type="button" data-t="" aria-pressed="${!selected}">All<small data-chip-count="">—</small></button>
    ${boards.map(([k,label,color]) => `<button type="button" data-t="${k}" style="--tint:${color}" aria-pressed="${selected === k}">${label}<small data-chip-count="${k}">—</small></button>`).join('')}</div>`;
}

export const masthead = `<header class="forum-window forum-hero">
  <div class="bbs-landscape" aria-hidden="true"><div class="bbs-flame"><i></i></div></div>
  <div class="bbs-title"><h2>Campfire Talk</h2><p>Appalachia Anomalies Community Forums</p></div>
</header>
<nav class="bbs-nav" aria-label="Forum navigation">
  <button id="findex">${forumGlyph('scroll')}Board index</button>
  <button data-t="" id="fall">${forumGlyph('doc')}All topics</button>
  <button id="fsearch">${forumGlyph('searchPx')}Search</button>
  <button id="funanswered">${forumGlyph('chat')}Unanswered</button>
  <button id="nt">${forumGlyph('pencil')}New thread</button>
</nav>`;

const bannerObserver = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('in-view', entry.isIntersecting);
});
let watchedBanner;
export function watchForumBanner(banner) {
  if (watchedBanner) bannerObserver.unobserve(watchedBanner);
  watchedBanner = banner;
  if (banner) bannerObserver.observe(banner);
}
document.addEventListener('visibilitychange', () => {
  if (watchedBanner) watchedBanner.classList.toggle('tab-hidden', document.hidden);
});

export const postExtras = prefix => `<details class="bbs-extras"><summary>Attachment &amp; signature</summary>
  <label>Attach an image<input type="file" id="${prefix}-image" accept="image/jpeg,image/png,image/webp"></label>
  <label>Attachment link (HTTPS)<input type="url" id="${prefix}-url" maxlength="1500" placeholder="https://"></label>
  <label>Signature<input id="${prefix}-sig" maxlength="160" placeholder="Optional signature for this post"></label>
  <label class="bbs-share-date"><input type="checkbox" id="${prefix}-joined"> Show my registration date on this post</label></details>`;
