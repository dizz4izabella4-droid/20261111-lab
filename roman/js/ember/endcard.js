const STYLE_ID = 'emberEndStyle';

const STYLE_CSS = `
.ember-endcard {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6vh 6vw;
  box-sizing: border-box;
  background: #000;
  color: #fff;
  opacity: 0;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  font-family: "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif;
  text-align: center;
}
.ember-endcard.show {
  display: flex;
}
.ember-endcard.ready {
  pointer-events: auto;
  cursor: pointer;
}
.ember-endcard .ember-end-title {
  margin: 0;
  font-weight: 200;
  font-size: clamp(22px, min(5.4vw, 7.8vh), 58px);
  line-height: 1.3;
  letter-spacing: 0.36em;
  padding-left: 0.36em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.94);
}
.ember-endcard .ember-end-sub {
  margin: clamp(12px, 2.6vh, 28px) 0 0;
  font-weight: 300;
  font-size: clamp(11px, min(1.8vw, 2.8vh), 16px);
  line-height: 1.5;
  letter-spacing: 0.3em;
  padding-left: 0.3em;
  color: rgba(255, 255, 255, 0.56);
}
`;

export class EndCard {
  constructor(parent = document.body) {
    this._parent = parent;
    this._visible = false;
    this._ready = false;
    this._onDone = null;
    this._timers = [];

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = STYLE_CSS;
      document.head.appendChild(style);
    }

    this._el = document.createElement('div');
    this._el.className = 'ember-endcard';
    this._el.setAttribute('lang', 'ja');

    this._titleEl = document.createElement('div');
    this._titleEl.className = 'ember-end-title';

    this._subEl = document.createElement('div');
    this._subEl.className = 'ember-end-sub';

    this._el.appendChild(this._titleEl);
    this._el.appendChild(this._subEl);
    this._parent.appendChild(this._el);

    this._handleEarly = () => {
      if (!this._ready) return;
      const cb = this._onDone;
      this.hide();
      if (cb) cb();
    };
  }

  show(title = '', sub = '', opts = {}) {
    this._clearTimers();
    this._detachListeners();

    const fadeIn = typeof opts.fadeIn === 'number' && opts.fadeIn >= 0 ? opts.fadeIn : 2.5;
    const hold = typeof opts.hold === 'number' && opts.hold >= 0 ? opts.hold : 4;
    const fadeOut = typeof opts.fadeOut === 'number' && opts.fadeOut >= 0 ? opts.fadeOut : 1.5;
    this._onDone = typeof opts.onDone === 'function' ? opts.onDone : null;

    this._titleEl.textContent = title;
    this._subEl.textContent = sub;
    this._subEl.style.display = sub ? '' : 'none';

    this._visible = true;
    this._ready = false;

    this._el.classList.remove('ready');
    this._el.classList.add('show');
    this._el.style.transition = 'none';
    this._el.style.opacity = '0';

    // Force layout flush so the fade-in transition starts cleanly from opacity 0
    void this._el.offsetWidth;

    if (fadeIn > 0) {
      this._el.style.transition = `opacity ${fadeIn}s ease`;
      this._el.style.opacity = '1';
    } else {
      this._el.style.opacity = '1';
    }

    const onFadeInEnd = () => {
      if (!this._visible) return;
      this._ready = true;
      this._el.classList.add('ready');
      this._attachListeners();

      const onHoldEnd = () => {
        if (!this._visible) return;
        this._ready = false;
        this._el.classList.remove('ready');
        this._detachListeners();

        const finish = () => {
          const cb = this._onDone;
          this.hide();
          if (cb) cb();
        };

        if (fadeOut > 0) {
          this._el.style.transition = `opacity ${fadeOut}s ease`;
          this._el.style.opacity = '0';
          this._timers.push(setTimeout(finish, fadeOut * 1000));
        } else {
          finish();
        }
      };

      this._timers.push(setTimeout(onHoldEnd, hold * 1000));
    };

    if (fadeIn > 0) {
      this._timers.push(setTimeout(onFadeInEnd, fadeIn * 1000));
    } else {
      onFadeInEnd();
    }
  }

  hide() {
    this._clearTimers();
    this._detachListeners();
    this._visible = false;
    this._ready = false;
    this._onDone = null;
    if (this._el) {
      this._el.classList.remove('show', 'ready');
      this._el.style.transition = 'none';
      this._el.style.opacity = '0';
    }
  }

  get visible() {
    return this._visible;
  }

  dispose() {
    this.hide();
    if (this._el && this._el.parentNode) {
      this._el.parentNode.removeChild(this._el);
    }
    this._el = null;
    this._titleEl = null;
    this._subEl = null;
    if (!document.querySelector('.ember-endcard')) {
      const style = document.getElementById(STYLE_ID);
      if (style && style.parentNode) style.parentNode.removeChild(style);
    }
  }

  _clearTimers() {
    for (let i = 0; i < this._timers.length; i++) {
      clearTimeout(this._timers[i]);
    }
    this._timers.length = 0;
  }

  _attachListeners() {
    if (this._el) {
      this._el.addEventListener('pointerdown', this._handleEarly);
    }
    window.addEventListener('keydown', this._handleEarly);
  }

  _detachListeners() {
    if (this._el) {
      this._el.removeEventListener('pointerdown', this._handleEarly);
    }
    window.removeEventListener('keydown', this._handleEarly);
  }
}
