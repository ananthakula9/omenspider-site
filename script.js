/* OmenSpider - site interactions + auto-updating uploads, no dependencies */

(function () {
  "use strict";

  var doc = document;
  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- footer year ---------- */
  var yearEl = doc.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- header state ---------- */
  var top = doc.querySelector(".top");
  function onScroll() {
    if (top) top.classList.toggle("is-stuck", (window.pageYOffset || 0) > 10);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- mobile menu ---------- */
  var burger = doc.getElementById("burger");
  var menu = doc.getElementById("menu");

  function setMenu(open) {
    if (!burger || !menu) return;
    menu.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  if (burger && menu) {
    burger.addEventListener("click", function () {
      setMenu(!menu.classList.contains("is-open"));
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("is-open")) {
        setMenu(false);
        burger.focus();
      }
    });
    doc.addEventListener("click", function (e) {
      if (!menu.classList.contains("is-open")) return;
      if (menu.contains(e.target) || burger.contains(e.target)) return;
      setMenu(false);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 880) setMenu(false);
    });
  }

  /* ---------- highlight the section you are reading ---------- */
  var menuLinks = Array.prototype.slice.call(doc.querySelectorAll('#menu a[href^="#"]'));
  var linkPairs = menuLinks
    .map(function (link) {
      var el = doc.querySelector(link.getAttribute("href"));
      return el ? { link: link, el: el } : null;
    })
    .filter(Boolean);

  if (linkPairs.length && "IntersectionObserver" in window) {
    var sectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          linkPairs.forEach(function (pair) {
            if (pair.el !== entry.target) return;
            pair.link.classList.toggle("is-active", entry.isIntersecting);
            if (entry.isIntersecting) {
              pair.link.setAttribute("aria-current", "location");
            } else {
              pair.link.removeAttribute("aria-current");
            }
          });
        });
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 }
    );
    linkPairs.forEach(function (pair) {
      sectionObserver.observe(pair.el);
    });
  }

  /* ---------- reveal on scroll ---------- */
  var revealEls = Array.prototype.slice.call(doc.querySelectorAll(".reveal"));
  if ("IntersectionObserver" in window && !reduceMotion) {
    var revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -5% 0px" }
    );
    revealEls.forEach(function (el) {
      revealObserver.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("is-in");
    });
  }

  /* ---------- hero video: click to load the player ---------- */
  var heroPlayer = doc.getElementById("hero-player");
  var heroPoster = doc.getElementById("hero-poster");
  var heroThumb = doc.getElementById("hero-thumb");
  var heroTag = doc.getElementById("hero-tag");
  var heroDate = doc.getElementById("hero-date");
  var heroTitle = doc.getElementById("hero-video-title");
  var heroPlay = doc.getElementById("hero-play");
  var heroVideo = {
    id: "hjU6nWAHE60",
    title: "DAY 3 TRAITOR SMP !!! GRINDING HAVING FUN !! NEW TEAM",
    published: "2026-12-11T02:53:48+00:00"
  };
  var heroLoaded = false;

  function thumbUrl(id) {
    return "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/maxresdefault.jpg";
  }

  heroThumb.addEventListener("error", function () {
    if (heroThumb.src.indexOf("maxresdefault") !== -1 && heroVideo.id) {
      heroThumb.src =
        "https://i.ytimg.com/vi/" + encodeURIComponent(heroVideo.id) + "/hqdefault.jpg";
    }
  });

  function playHeroVideo() {
    if (!heroPlayer || heroLoaded || !heroVideo.id) return;
    heroLoaded = true;

    var frame = doc.createElement("iframe");
    frame.src =
      "https://www.youtube-nocookie.com/embed/" +
      encodeURIComponent(heroVideo.id) +
      "?autoplay=1&rel=0&modestbranding=1&playsinline=1";
    frame.title = heroVideo.title || "OmenSpider video";
    frame.setAttribute(
      "allow",
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    );
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.setAttribute("allowfullscreen", "");
    heroPlayer.appendChild(frame);
    heroPlayer.classList.add("is-playing");
  }

  if (heroPoster) heroPoster.addEventListener("click", playHeroVideo);

  if (heroPlay) {
    heroPlay.addEventListener("click", function () {
      if (heroPlayer) {
        heroPlayer.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "center"
        });
      }
      window.setTimeout(playHeroVideo, reduceMotion ? 0 : 520);
    });
  }

  /* ---------- newest uploads, pulled from the YouTube feed ---------- */
  var FEED_URL =
    "https://www.youtube.com/feeds/videos.xml?channel_id=UCN_M5z5bLSdzTYVHjgUnpuQ";
  var grid = doc.getElementById("video-grid");
  var CACHE_KEY = "omenspider-videos-v1";
  var CACHE_TTL = 10 * 60 * 1000;
  var LIMIT = 8;

  function parseDate(value) {
    if (!value) return null;
    var normalized = String(value).trim().replace(" ", "T");
    var date = new Date(normalized);
    if (isNaN(date.getTime())) date = new Date(normalized + "Z");
    return isNaN(date.getTime()) ? null : date;
  }

  function prettyDate(date) {
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function prettyViews(count) {
    if (typeof count !== "number" || isNaN(count)) return "";
    if (count >= 1000000) return (count / 1000000).toFixed(1).replace(/\.0$/, "") + "M views";
    if (count >= 1000) return (count / 1000).toFixed(1).replace(/\.0$/, "") + "K views";
    return count + (count === 1 ? " view" : " views");
  }

  function parseFeedXml(text) {
    var xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.getElementsByTagName("parsererror").length) throw new Error("Bad XML");

    return Array.prototype.slice.call(xml.getElementsByTagName("entry")).map(function (entry) {
      var idEl = entry.getElementsByTagName("yt:videoId")[0];
      var titleEl = entry.getElementsByTagName("title")[0];
      var linkEl = entry.querySelector('link[rel="alternate"]');
      var pubEl = entry.getElementsByTagName("published")[0];
      var statsEl = entry.getElementsByTagName("media:statistics")[0];
      var id = idEl ? idEl.textContent.trim() : "";
      return {
        id: id,
        title: titleEl ? titleEl.textContent.trim() : "Untitled video",
        link: linkEl ? linkEl.getAttribute("href") : "https://www.youtube.com/watch?v=" + id,
        published: pubEl ? pubEl.textContent.trim() : "",
        views: statsEl ? parseInt(statsEl.getAttribute("views"), 10) : null
      };
    }).filter(function (v) {
      return !!v.id;
    });
  }

  function fetchText(url, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = window.setTimeout(function () {
        if (done) return;
        done = true;
        reject(new Error("Timed out"));
      }, ms);
      fetch(url, { credentials: "omit" })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.text();
        })
        .then(function (text) {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          resolve(text);
        })
        .catch(function (err) {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          reject(err);
        });
    });
  }

  function readCache() {
    try {
      var raw = window.sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if (!saved || !Array.isArray(saved.videos) || !saved.videos.length) return null;
      if (Date.now() - saved.at > CACHE_TTL) return null;
      return saved.videos;
    } catch (err) {
      return null;
    }
  }

  function writeCache(videos) {
    try {
      window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), videos: videos }));
    } catch (err) {
      /* storage blocked: not important */
    }
  }

  function updateHero(video) {
    if (!video || !video.id) return;
    heroVideo = video;
    heroLoaded = false;
    if (heroPlayer) {
      var frame = heroPlayer.querySelector("iframe");
      if (frame) frame.remove();
      heroPlayer.classList.remove("is-playing");
    }
    var date = parseDate(video.published);
    heroThumb.src = thumbUrl(video.id);
    if (heroTitle) heroTitle.textContent = video.title;
    if (heroDate) heroDate.textContent = (date ? prettyDate(date) + " / " : "") + "Newest upload";
    if (heroTag) heroTag.textContent = "Newest upload";
    if (heroPoster) heroPoster.setAttribute("aria-label", "Play: " + video.title);
  }

  function renderVideos(videos) {
    if (!grid) return;
    var now = Date.now();
    var fragment = doc.createDocumentFragment();

    videos.slice(0, LIMIT).forEach(function (video, index) {
      var card = doc.createElement("a");
      card.className = "vcard";
      card.href = video.link;
      card.target = "_blank";
      card.rel = "noopener";

      var thumb = doc.createElement("div");
      thumb.className = "vthumb";

      var img = doc.createElement("img");
      img.src = thumbUrl(video.id);
      img.alt = "";
      img.width = 1280;
      img.height = 720;
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("error", function () {
        if (img.src.indexOf("maxresdefault") !== -1) {
          img.src = "https://i.ytimg.com/vi/" + encodeURIComponent(video.id) + "/hqdefault.jpg";
        }
      });
      thumb.appendChild(img);

      var num = doc.createElement("span");
      num.className = "vnum";
      num.setAttribute("aria-hidden", "true");
      num.textContent = (index < 9 ? "0" : "") + (index + 1);
      thumb.appendChild(num);

      var date = parseDate(video.published);
      if (date && now - date.getTime() < 10 * 24 * 60 * 60 * 1000) {
        var fresh = doc.createElement("span");
        fresh.className = "vnew";
        fresh.textContent = "New";
        thumb.appendChild(fresh);
      }

      var play = doc.createElement("span");
      play.className = "vplay";
      play.setAttribute("aria-hidden", "true");
      play.innerHTML =
        '<svg viewBox="0 0 16 16" focusable="false"><path d="M4 2v12l10-6z"/></svg>';
      thumb.appendChild(play);

      var body = doc.createElement("div");
      body.className = "vbody";

      var title = doc.createElement("h3");
      title.className = "vtitle";
      title.textContent = video.title;
      body.appendChild(title);

      var meta = doc.createElement("p");
      meta.className = "vmeta";
      if (date) {
        var d = doc.createElement("span");
        d.textContent = prettyDate(date);
        meta.appendChild(d);
      }
      var views = prettyViews(video.views);
      if (views) {
        var v = doc.createElement("span");
        v.textContent = views;
        meta.appendChild(v);
      }
      if (meta.childNodes.length) body.appendChild(meta);

      card.appendChild(thumb);
      card.appendChild(body);
      fragment.appendChild(card);
    });

    grid.textContent = "";
    grid.appendChild(fragment);
  }

  function showError() {
    if (!grid) return;
    grid.textContent = "";
    var note = doc.createElement("p");
    note.className = "status";
    note.appendChild(doc.createTextNode("The uploads could not load right now. "));
    var link = doc.createElement("a");
    link.href = "https://www.youtube.com/@OmenSpider/videos";
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Watch on YouTube \u2197";
    note.appendChild(link);
    grid.appendChild(note);
  }

  function loadVideos() {
    var cached = readCache();
    if (cached) {
      updateHero(cached[0]);
      renderVideos(cached);
      return;
    }

    var xmlUrl = "https://proxy.cors.dev/" + FEED_URL;
    var jsonUrl = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(FEED_URL);

    fetchText(xmlUrl, 9000)
      .then(parseFeedXml)
      .catch(function () {
        return fetchText(jsonUrl, 9000).then(function (text) {
          var data = JSON.parse(text);
          if (!data || data.status !== "ok" || !Array.isArray(data.items)) {
            throw new Error("Feed unavailable");
          }
          return data.items.map(function (item) {
            var id = String(item.guid || "").replace("yt:video:", "");
            return {
              id: id,
              title: item.title || "Untitled video",
              link: item.link || "https://www.youtube.com/watch?v=" + id,
              published: item.pubDate || "",
              views: null
            };
          });
        });
      })
      .then(function (videos) {
        if (!videos.length) throw new Error("No videos");
        writeCache(videos);
        updateHero(videos[0]);
        renderVideos(videos);
      })
      .catch(function () {
        showError();
      });
  }

  if (grid) loadVideos();
})();
