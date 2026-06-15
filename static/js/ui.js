// Shared UI helpers: toast notifications + custom cursor.
// Exposes window.toast(msg, kind) globally.

(function () {
    'use strict';

    // --- Toasts ---------------------------------------------------------
    function ensureRoot() {
        let root = document.getElementById('toastRoot');
        if (!root) {
            root = document.createElement('div');
            root.id = 'toastRoot';
            root.className = 'toast-root';
            root.setAttribute('aria-live', 'polite');
            document.body.appendChild(root);
        }
        return root;
    }

    function toast(message, kind, opts) {
        kind = kind || 'info';
        opts = opts || {};
        const ms = typeof opts.duration === 'number' ? opts.duration : 4000;
        const root = ensureRoot();
        const el = document.createElement('div');
        el.className = 'toast toast-' + kind;
        el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
        el.textContent = message;
        root.appendChild(el);
        // trigger entry animation
        requestAnimationFrame(() => el.classList.add('toast-show'));
        const remove = () => {
            el.classList.remove('toast-show');
            setTimeout(() => el.remove(), 250);
        };
        const t = setTimeout(remove, ms);
        el.addEventListener('click', () => { clearTimeout(t); remove(); });
    }

    window.toast = toast;

    // --- Debounce helper ------------------------------------------------
    window.debounce = function (fn, wait) {
        let h;
        return function (...args) {
            clearTimeout(h);
            h = setTimeout(() => fn.apply(this, args), wait);
        };
    };
})();
