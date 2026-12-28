/**
 * Renders the repetitive Shop catalog grid into `#shop-scroll-container`
 * so `index.html` stays lean and declarative.
 */
export function renderShopCatalogMarkup(): string {
  return `
    <div class="shop-bundle-card is-special">
      <div class="bundle-header">
        <div>
          <span class="promo-tag">80% OFF</span>
          <h3>Starter City Bundle</h3>
        </div>
        <span class="resource-pill">
          <span class="ui-icon" data-icon="heart" data-icon-size="15"></span>
          <span>Full + 4 Boosters</span>
        </span>
      </div>
      <p>Get +2 Undo, +2 Shuffle, +2 Park 3, +2 Magnet and refill all 5 Hearts!</p>
      <button class="btn btn-success" data-buy-item="starter-bundle" type="button">
        <span>Buy Now ·</span>
        <span class="ui-icon" data-icon="coin" data-icon-size="16"></span>
        <span>850</span>
      </button>
    </div>

    <div class="shop-grid">
      <div class="shop-item-card">
        <div class="shop-icon" data-icon="undo" data-icon-size="30"></div>
        <strong>+3 Undo</strong>
        <span>Step back one move</span>
        <button class="btn btn-primary" data-buy-item="pack-undo" type="button">
          <span class="ui-icon" data-icon="coin" data-icon-size="15"></span>
          <span>900</span>
        </button>
      </div>
      <div class="shop-item-card">
        <div class="shop-icon" data-icon="shuffle" data-icon-size="30"></div>
        <strong>+2 Shuffle</strong>
        <span>Remix board bike colors</span>
        <button class="btn btn-primary" data-buy-item="pack-shuffle" type="button">
          <span class="ui-icon" data-icon="coin" data-icon-size="15"></span>
          <span>600</span>
        </button>
      </div>
      <div class="shop-item-card">
        <div class="shop-icon" data-icon="collection" data-icon-size="30"></div>
        <strong>+3 Park 3</strong>
        <span>Store 3 bikes in reserve row</span>
        <button class="btn btn-primary" data-buy-item="pack-reserve" type="button">
          <span class="ui-icon" data-icon="coin" data-icon-size="15"></span>
          <span>2,700</span>
        </button>
      </div>
      <div class="shop-item-card">
        <div class="shop-icon" data-icon="magnet" data-icon-size="30"></div>
        <strong>+2 Magnet</strong>
        <span>Clear one blocked triplet</span>
        <button class="btn btn-primary" data-buy-item="pack-magnet" type="button">
          <span class="ui-icon" data-icon="coin" data-icon-size="15"></span>
          <span>1,200</span>
        </button>
      </div>
    </div>

    <div class="shop-bundle-card">
      <div class="bundle-header">
        <strong class="inline-icon-row">
          <span class="ui-icon" data-icon="heart" data-icon-size="18"></span>
          <span>Refill 1 Heart</span>
        </strong>
        <span id="shop-heart-cooldown">Hearts Full (5/5) · 30m/heart</span>
      </div>
      <button class="btn btn-secondary" data-buy-item="refill-hearts" type="button">
        <span>Refill +1 ·</span>
        <span class="ui-icon" data-icon="coin" data-icon-size="15"></span>
        <span>900</span>
      </button>
    </div>

    <div class="shop-bundle-card">
      <div class="bundle-header">
        <strong>Live Store &amp; Rewarded Video</strong>
        <span>Ads &amp; IAP</span>
      </div>
      <div class="shop-iap-actions">
        <button class="btn btn-success btn-sm" data-buy-item="watch-ad-heart" type="button">
          Watch Ad (+1 Heart)
        </button>
        <button class="btn btn-primary btn-sm" data-buy-item="iap-no-ads" type="button">
          No Ads ($2.99)
        </button>
        <button class="btn btn-primary btn-sm" data-buy-item="iap-tour-pass" type="button">
          Tour Pass ($4.99)
        </button>
      </div>
    </div>
  `;
}
