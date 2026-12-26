/**
 * VISIONNA COMMUNICATION - Interactions
 * Handles: loader, header, mobile nav, reveal, accordions, filters, form, modal.
 */
(() => {
  'use strict';

  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));

  /* ---------- Loader ---------- */
  const loader = $('#loader');
  const body = document.body;

  function hideLoader() {
    if (!loader) return;
    loader.classList.add('is-hidden');
    body.classList.remove('loading');
    // let hero reveals trigger after loader
    setTimeout(() => {
      // trigger reveals already in view
      handleReveals();
    }, 100);
  }

  function initLoader() {
    if (!loader) return;
    body.classList.add('loading');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minTime = reduced ? 200 : 2400;
    const start = performance.now();

    const finish = () => {
      const elapsed = performance.now() - start;
      const remaining = Math.max(0, minTime - elapsed);
      setTimeout(hideLoader, remaining);
    };

    if (document.readyState === 'complete') {
      finish();
    } else {
      window.addEventListener('load', finish, { once: true });
    }
    // Safety fallback
    setTimeout(hideLoader, 4500);
  }

  /* ---------- Header scroll ---------- */
  const header = $('#site-header');
  function handleHeader() {
    if (!header) return;
    const scrolled = window.scrollY > 20;
    header.classList.toggle('scrolled', scrolled);
  }

  /* ---------- Mobile nav ---------- */
  const toggle = $('#nav-toggle');
  const nav = $('#main-nav');

  function openNav() {
    toggle.classList.add('active');
    nav.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Fermer le menu');
    body.classList.add('nav-open');
  }
  function closeNav() {
    toggle.classList.remove('active');
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Ouvrir le menu');
    body.classList.remove('nav-open');
  }

  function initNav() {
    if (!toggle || !nav) return;
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.contains('is-open');
      isOpen ? closeNav() : openNav();
    });

    // Close on link click
    $$('.main-nav__link', nav).forEach(link => {
      link.addEventListener('click', () => {
        closeNav();
      });
    });

    // Close on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        closeNav();
        toggle.focus();
      }
    });

    // Reset on resize to desktop
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.innerWidth > 980) {
          closeNav();
        }
      }, 100);
    });
  }

  /* ---------- Reveal on scroll ---------- */
  let revealObserver;
  function initReveal() {
    const items = $$('.reveal');
    if (!items.length) return;

    // Stagger children inside some containers
    $$('.hero__content .reveal').forEach((el, i) => {
      el.style.setProperty('--d', (i * 0.12) + 's');
    });

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      items.forEach(el => el.classList.add('is-visible'));
      return;
    }

    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    items.forEach(el => revealObserver.observe(el));
  }

  function handleReveals() {
    // manually reveal hero items visible on load
    $$('.hero .reveal').forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight) el.classList.add('is-visible');
    });
  }

  /* ---------- Accordions (Expertises) ---------- */
  function initAccordions() {
    const items = $$('.expertise-item');
    if (!items.length) return;

    items.forEach((item) => {
      const btn = $('.expertise-item__head', item);
      const panel = $('.expertise-item__body', item);
      if (!btn || !panel) return;

      btn.addEventListener('click', () => {
        const isOpen = item.classList.contains('is-open');

        // close others
        items.forEach(other => {
          if (other === item) return;
          const otherBtn = $('.expertise-item__head', other);
          const otherPanel = $('.expertise-item__body', other);
          other.classList.remove('is-open');
          if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          if (otherPanel) otherPanel.style.maxHeight = '0px';
        });

        // toggle current
        item.classList.toggle('is-open', !isOpen);
        btn.setAttribute('aria-expanded', String(!isOpen));
        panel.style.maxHeight = !isOpen ? panel.scrollHeight + 'px' : '0px';
      });
    });

    // Open first by default on desktop for a nice initial state
    const first = items[0];
    if (first && window.innerWidth > 700) {
      const btn = $('.expertise-item__head', first);
      const panel = $('.expertise-item__body', first);
      first.classList.add('is-open');
      if (btn) btn.setAttribute('aria-expanded', 'true');
      if (panel) panel.style.maxHeight = panel.scrollHeight + 'px';
    }

    // Recalculate heights on resize
    window.addEventListener('resize', () => {
      items.forEach(item => {
        if (!item.classList.contains('is-open')) return;
        const panel = $('.expertise-item__body', item);
        if (panel) panel.style.maxHeight = panel.scrollHeight + 'px';
      });
    });
  }

  /* ---------- Galerie animée des réalisations (filtres + carrousel + lightbox) ---------- */
  function initShowcase() {
    const buttons = $$('.filter-btn');
    const stage = $('#showcase-stage');
    const slides = $$('.showcase__slide');
    const thumbs = $$('.showcase__thumb');
    const counter = $('#showcase-counter');
    const progress = $('#showcase-progress');
    const prevBtn = $('#showcase-prev');
    const nextBtn = $('#showcase-next');
    if (!slides.length) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const AUTOPLAY_MS = 5200;
    let current = 0;
    let timer = null;
    let paused = false;

    const visibleSlides = () => slides.filter(s => !s.classList.contains('is-hidden'));
    const visibleThumbs = () => thumbs.filter(t => !t.classList.contains('is-hidden'));

    function hydrateVideo(video) {
      if (!video) return;
      let changed = false;
      $$('source[data-lazy-src]', video).forEach(source => {
        source.setAttribute('src', source.getAttribute('data-lazy-src'));
        source.removeAttribute('data-lazy-src');
        changed = true;
      });
      if (changed) video.load();
    }

    thumbs.forEach(t => t.setAttribute('aria-pressed', String(t.classList.contains('is-active'))));

    // Charge les miniatures vidéo uniquement à l'approche du carrousel (économie de bande passante)
    const thumbStrip = $('#showcase-thumbs');
    if (thumbStrip && 'IntersectionObserver' in window) {
      const thumbObserver = new IntersectionObserver((entries, obs) => {
        if (entries.some(e => e.isIntersecting)) {
          thumbs.forEach(t => hydrateVideo($('video', t)));
          obs.disconnect();
        }
      }, { rootMargin: '300px 0px' });
      thumbObserver.observe(thumbStrip);
    } else {
      thumbs.forEach(t => hydrateVideo($('video', t)));
    }

    function restartProgress() {
      if (!progress) return;
      progress.classList.remove('is-running');
      // force reflow to restart animation
      void progress.offsetWidth;
      if (!reduced && !paused && visibleSlides().length > 1) {
        progress.classList.add('is-running');
      }
    }

    function stopAutoplay() {
      if (timer) clearInterval(timer);
      timer = null;
      if (progress) progress.classList.remove('is-running');
    }

    function startAutoplay() {
      stopAutoplay();
      if (reduced || paused || document.hidden) return;
      if (visibleSlides().length < 2) return;
      timer = setInterval(() => go(1), AUTOPLAY_MS);
      restartProgress();
    }

    function go(delta) {
      const list = visibleSlides();
      if (!list.length) return;
      const activeIndex = list.indexOf(slides[current]);
      const nextIndex = activeIndex === -1 ? 0 : (activeIndex + delta + list.length) % list.length;
      show(list[nextIndex]);
    }

    function show(target) {
      if (!target) return;
      slides.forEach(s => {
        const vid = s.querySelector('video');
        if (s === target) {
          s.classList.remove('is-leaving');
          s.classList.add('is-active');
          if (vid) {
            hydrateVideo(vid);
            try { vid.currentTime = 0; } catch (_) {}
            vid.play().catch(() => {});
          }
        } else {
          if (s.classList.contains('is-active')) {
            s.classList.remove('is-active');
            s.classList.add('is-leaving');
            setTimeout(() => s.classList.remove('is-leaving'), 900);
          }
          if (vid) { vid.pause(); }
        }
      });
      current = slides.indexOf(target);

      thumbs.forEach((t, i) => {
        const active = i === current;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-pressed', String(active));
      });

      if (counter) {
        const list = visibleSlides();
        const pos = list.indexOf(target) + 1;
        counter.textContent = `${String(pos).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
      }
      restartProgress();
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { go(-1); startAutoplay(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { go(1); startAutoplay(); });

    thumbs.forEach((t, i) => {
      t.addEventListener('click', () => {
        const list = visibleSlides();
        const slide = slides[i];
        if (!slide || slide.classList.contains('is-hidden')) return;
        show(slide);
        startAutoplay();
      });
    });

    // Filtres : s'appliquent aux diapositives et aux miniatures
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        buttons.forEach(b => b.classList.toggle('is-active', b === btn));
        slides.forEach(s => {
          const cats = (s.dataset.category || '').toLowerCase().split(/\s+/);
          const match = filter === 'all' || cats.includes(filter);
          s.classList.toggle('is-hidden', !match);
        });
        thumbs.forEach(t => {
          const cats = (t.dataset.category || '').toLowerCase().split(/\s+/);
          const match = filter === 'all' || cats.includes(filter);
          t.classList.toggle('is-hidden', !match);
        });
        const list = visibleSlides();
        if (list.length) {
          show(list[0]);
        } else if (counter) {
          counter.textContent = '00 / 00';
          if (progress) progress.classList.remove('is-running');
        }
        startAutoplay();
      });
    });

    // Pause au survol / focus / onglet caché
    if (stage) {
      stage.addEventListener('mouseenter', () => { paused = true; stopAutoplay(); });
      stage.addEventListener('mouseleave', () => { paused = false; startAutoplay(); });
      stage.addEventListener('focusin', () => { paused = true; stopAutoplay(); });
      stage.addEventListener('focusout', () => { paused = false; startAutoplay(); });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAutoplay();
      else startAutoplay();
    });

    // Balayage tactile (mobile)
    let touchX = null;
    if (stage) {
      stage.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
      stage.addEventListener('touchend', (e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) > 45) { go(dx < 0 ? 1 : -1); startAutoplay(); }
      }, { passive: true });
    }

    /* Lightbox */
    const lightbox = $('#lightbox');
    const lbImg = $('#lightbox-img');
    const lbCaption = $('#lightbox-caption');
    const lbClose = $('#lightbox-close');
    const lbPrev = $('#lightbox-prev');
    const lbNext = $('#lightbox-next');
    let lbOpen = false;
    let lastFocus = null;

    const lbVideo = $('#lightbox-video');

    function activeSlide() {
      return slides.find(x => x.classList.contains('is-active') && !x.classList.contains('is-hidden'))
        || visibleSlides().find(x => x === slides[current])
        || visibleSlides()[0]
        || slides[current];
    }

    function updateLightbox() {
      const slide = activeSlide();
      if (!slide) return;
      const img = $('img', slide);
      const video = $('video', slide);

      if (video && lbVideo) {
        hydrateVideo(video);
        const source = $('source', video);
        const src = source ? (source.getAttribute('src') || '').split('#')[0] : '';
        if (lbImg) { lbImg.removeAttribute('src'); lbImg.style.display = 'none'; }
        lbVideo.style.display = 'block';
        if (src && lbVideo.getAttribute('src') !== src) {
          lbVideo.src = src;
          lbVideo.load();
        }
        lbVideo.muted = true;
        lbVideo.play().catch(() => {});
      } else {
        if (lbVideo) { lbVideo.pause(); lbVideo.removeAttribute('src'); lbVideo.load(); lbVideo.style.display = 'none'; }
        if (lbImg) {
          lbImg.style.display = 'block';
          if (img) {
            lbImg.src = img.src;
            lbImg.alt = img.alt || '';
          } else {
            lbImg.removeAttribute('src');
            lbImg.alt = '';
          }
        }
      }

      if (lbCaption) {
        lbCaption.replaceChildren();
        const strong = document.createElement('strong');
        strong.textContent = slide.dataset.title || '';
        lbCaption.appendChild(strong);
        lbCaption.appendChild(document.createTextNode(`${slide.dataset.cat || ''} — ${slide.dataset.sub || ''}`));
      }
    }

    function openLightbox() {
      if (!lightbox) return;
      lastFocus = document.activeElement;
      updateLightbox();
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      body.classList.add('nav-open');
      lbOpen = true;
      stopAutoplay();
      if (lbClose) lbClose.focus();
    }
    function closeLightbox() {
      if (!lightbox) return;
      if (lbVideo) { lbVideo.pause(); lbVideo.removeAttribute('src'); lbVideo.load(); }
      if (lbImg) { lbImg.removeAttribute('src'); }
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      body.classList.remove('nav-open');
      lbOpen = false;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
      startAutoplay();
    }

    if (stage) stage.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const clickedSlide = e.target.closest('.showcase__slide');
      if (clickedSlide && !clickedSlide.classList.contains('is-hidden')) {
        show(clickedSlide);
      }
      openLightbox();
    });
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    $$('[data-lightbox-close]', lightbox).forEach(el => el.addEventListener('click', closeLightbox));
    if (lbPrev) lbPrev.addEventListener('click', () => { go(-1); updateLightbox(); });
    if (lbNext) lbNext.addEventListener('click', () => { go(1); updateLightbox(); });
    document.addEventListener('keydown', (e) => {
      if (!lbOpen) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') { go(1); updateLightbox(); }
      if (e.key === 'ArrowLeft') { go(-1); updateLightbox(); }
    });
    if (stage) stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { go(1); startAutoplay(); }
      if (e.key === 'ArrowLeft') { go(-1); startAutoplay(); }
    });

    startAutoplay();
  }

  /* ---------- Quote prefill (service links) ---------- */
  function initQuoteLinks() {
    const links = $$('.js-quote');
    const select = $('#service');
    if (!links.length || !select) return;

    links.forEach(link => {
      link.addEventListener('click', () => {
        const service = link.dataset.service;
        if (!service) return;
        // Set value if exists
        const options = Array.from(select.options);
        const match = options.find(o => o.value === service || o.textContent.trim() === service);
        if (match) {
          select.value = match.value;
          // clear error if any
          const field = select.closest('.field');
          if (field) {
            field.classList.remove('has-error');
            const err = $('.field__error', field);
            if (err) err.textContent = '';
          }
        }
      });
    });
  }

  /* ---------- Form validation & submission ---------- */
  function initForm() {
    const form = $('#quote-form');
    const feedback = $('#form-feedback');
    if (!form) return;
    const guard = window.VisionnaGuard;

    const fields = {
      name: { el: $('#name') },
      company: { el: $('#company') },
      email: { el: $('#email') },
      phone: { el: $('#phone') },
      service: { el: $('#service') },
      message: { el: $('#message') }
    };

    function showError(key, msg) {
      const f = fields[key];
      if (!f || !f.el) return;
      const fieldWrap = f.el.closest('.field');
      const err = fieldWrap ? $('.field__error', fieldWrap) : null;
      if (fieldWrap) fieldWrap.classList.toggle('has-error', !!msg);
      if (err) err.textContent = msg;
    }

    function setFeedback(type, text, bold) {
      if (!feedback) return;
      feedback.className = 'form-feedback is-visible ' + type;
      feedback.replaceChildren();
      if (bold) {
        const strong = document.createElement('strong');
        strong.textContent = bold;
        feedback.appendChild(strong);
        feedback.appendChild(document.createTextNode(' ' + text));
      } else {
        feedback.textContent = text;
      }
    }

    function clearFeedback() {
      if (!feedback) return;
      feedback.className = 'form-feedback';
      feedback.replaceChildren();
    }

    function validateField(key) {
      const f = fields[key];
      if (!f || !f.el) return true;
      const msg = guard ? guard.validateField(key, f.el.value) : '';
      showError(key, msg);
      return !msg;
    }

    // Live validation
    Object.keys(fields).forEach(key => {
      const f = fields[key];
      if (!f.el) return;
      const eventType = f.el.tagName === 'SELECT' ? 'change' : 'input';
      f.el.addEventListener(eventType, () => validateField(key));
      f.el.addEventListener('blur', () => validateField(key));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearFeedback();

      if (!guard) {
        setFeedback('is-error', 'Le module de sécurité du formulaire est indisponible. Merci de nous écrire directement par e-mail ou WhatsApp.');
        return;
      }

      let ok = true;
      Object.keys(fields).forEach(key => {
        if (!validateField(key)) ok = false;
      });

      if (!ok) {
        const firstInvalid = Object.keys(fields).find(k => fields[k].el && guard.validateField(k, fields[k].el.value));
        if (firstInvalid && fields[firstInvalid].el) fields[firstInvalid].el.focus();
        setFeedback('is-error', 'Veuillez vérifier les champs indiqués avant d\'envoyer votre demande.');
        return;
      }

      if (!guard.rateLimit()) {
        setFeedback('is-error', 'Trop de demandes envoyées en peu de temps. Veuillez patienter une minute ou nous contacter directement sur WhatsApp.');
        return;
      }

      const raw = {};
      Object.keys(fields).forEach(key => { raw[key] = fields[key].el ? fields[key].el.value : ''; });
      const mailto = guard.buildMailto(raw);
      if (!mailto) {
        setFeedback('is-error', 'La demande n\'a pas pu être préparée. Merci de nous écrire directement par e-mail ou WhatsApp.');
        return;
      }

      // Show success and open mail client
      setFeedback(
        'is-success',
        'Votre application e-mail va s\'ouvrir pour envoyer la demande à Visionna Communication. Vous pouvez aussi nous écrire directement sur WhatsApp pour une réponse plus rapide.',
        'Votre message est prêt.'
      );

      // Small delay to let user see the message
      setTimeout(() => {
        window.location.href = mailto;
      }, 350);
    });
  }

  /* ---------- Legal modal ---------- */
  function initModal() {
    const modal = $('#legal-modal');
    const backdrop = $('#modal-backdrop');
    const closeBtn = $('#modal-close');
    const content = $('#modal-content');
    const title = $('#legal-modal-title');
    const openMentions = $('#open-mentions');
    const openPrivacy = $('#open-privacy');
    if (!modal || !content || !title) return;

    const mentions = `
      <h4>Éditeur du site</h4>
      <p><strong>Visionna Communication</strong><br>
      Agence de communication 360°<br>
      Abidjan, Cocody — Côte d'Ivoire</p>

      <h4>Contact</h4>
      <p>Téléphone : <a href="tel:+2250142768052">+225 01 42 76 80 52</a> / <a href="tel:+2250170523277">+225 01 70 52 32 77</a><br>
      WhatsApp : <a href="https://wa.me/2250707334881" target="_blank" rel="noopener noreferrer">+225 07 073 348 81</a><br>
      E-mail : <a href="mailto:contact.visionna.communication@gmail.com">contact.visionna.communication@gmail.com</a></p>

      <h4>Directeur de la publication</h4>
      <p>La direction de Visionna Communication.</p>

      <h4>Hébergement</h4>
      <p>L'hébergement du site dépend du prestataire choisi lors de la mise en ligne (à renseigner lors du déploiement).</p>

      <h4>Propriété intellectuelle</h4>
      <p>L'ensemble des contenus présents sur ce site (textes, visuels, logo, graphismes, structure, éléments de marque) est la propriété de Visionna Communication ou fait l'objet d'une autorisation d'utilisation. Toute reproduction, représentation, modification ou diffusion, totale ou partielle, sans autorisation préalable écrite est interdite.</p>

      <h4>Responsabilité</h4>
      <p>Visionna Communication s'efforce de fournir des informations exactes et à jour. Toutefois, la responsabilité de l'agence ne saurait être engagée en cas d'erreur, d'omission ou d'indisponibilité temporaire du site.</p>
    `;

    const privacy = `
      <h4>Données collectées</h4>
      <p>Lorsque vous utilisez le formulaire de contact, nous pouvons collecter les informations suivantes : nom, entreprise, adresse e-mail, numéro de téléphone, service souhaité et contenu de votre message.</p>

      <h4>Finalité</h4>
      <p>Ces informations sont utilisées uniquement pour :</p>
      <ul>
        <li>répondre à votre demande de devis ou d'information ;</li>
        <li>vous recontacter dans le cadre de votre projet ;</li>
        <li>assurer le suivi commercial de la relation.</li>
      </ul>

      <h4>Base de traitement</h4>
      <p>Le traitement repose sur votre demande volontaire de contact et sur l'intérêt légitime de Visionna Communication à répondre aux sollicitations professionnelles.</p>

      <h4>Conservation</h4>
      <p>Les données sont conservées pendant la durée nécessaire au traitement de votre demande et au suivi de la relation commerciale, puis archivées ou supprimées selon les obligations applicables.</p>

      <h4>Partage des données</h4>
      <p>Vos données ne sont ni vendues ni cédées à des tiers à des fins commerciales. Elles peuvent être traitées par des outils techniques nécessaires au fonctionnement du site (hébergement, messagerie) dans la stricte limite de leurs fonctions.</p>

      <h4>Vos droits</h4>
      <p>Vous pouvez demander l'accès, la rectification ou la suppression de vos données en écrivant à : <a href="mailto:contact.visionna.communication@gmail.com">contact.visionna.communication@gmail.com</a>.</p>

      <h4>Cookies</h4>
      <p>Ce site vitrine n'utilise pas de cookies publicitaires. Des cookies techniques peuvent être déposés par l'hébergeur ou des services tiers intégrés lors du déploiement.</p>
    `;

    let lastFocus = null;

    function openModal(type) {
      lastFocus = document.activeElement;
      if (type === 'privacy') {
        title.textContent = 'Politique de confidentialité';
        content.replaceChildren(...Array.from(new DOMParser().parseFromString(privacy, 'text/html').body.childNodes));
      } else {
        title.textContent = 'Mentions légales';
        content.replaceChildren(...Array.from(new DOMParser().parseFromString(mentions, 'text/html').body.childNodes));
      }
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      body.classList.add('nav-open');
      closeBtn.focus();
    }

    function closeModal() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      body.classList.remove('nav-open');
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }

    if (openMentions) openMentions.addEventListener('click', (e) => { e.preventDefault(); openModal('mentions'); });
    if (openPrivacy) openPrivacy.addEventListener('click', (e) => { e.preventDefault(); openModal('privacy'); });
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (backdrop) backdrop.addEventListener('click', closeModal);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });
  }

  /* ---------- Footer year ---------- */
  function initYear() {
    const y = $('#year');
    if (y) y.textContent = new Date().getFullYear();
  }

  /* ---------- Smooth anchor offset (fixed header) ---------- */
  function initAnchorOffset() {
    // Native smooth scroll is on; handle offset for hash links
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const headerH = header ? header.offsetHeight : 80;
      const top = target.getBoundingClientRect().top + window.scrollY - headerH - 10;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      // update hash without jump
      history.pushState(null, '', id);
    });
  }



  /* ---------- Back to top ---------- */
  function initBackToTop() {
    const btn = document.getElementById('back-to-top');
    if (!btn) return;
    const toggle = () => {
      btn.classList.toggle('is-visible', window.scrollY > 700);
    };
    window.addEventListener('scroll', toggle, { passive: true });
    toggle();
    btn.addEventListener('click', () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
  }
  /* ---------- Init ---------- */
  function init() {
    initLoader();
    initYear();
    initBackToTop();
    initNav();
    initReveal();
    initAccordions();
    initShowcase();
    initQuoteLinks();
    initForm();
    initModal();
    initAnchorOffset();
    handleHeader();
    window.addEventListener('scroll', handleHeader, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
