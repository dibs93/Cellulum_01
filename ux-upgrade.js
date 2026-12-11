/* DESKTOP READING UX UPGRADE + MOBILE HEADER POLISH */
(function initCellulumReadingUXUpgrade() {
  document.addEventListener("DOMContentLoaded", function () {
    /* 1. Prevent mobile subtitle from touching the 5 header icon buttons */
    if (!document.getElementById("uxUpgradeMobileCss")) {
      var st = document.createElement("style");
      st.id = "uxUpgradeMobileCss";
      st.textContent = "@media (max-width: 640px) { .cellulum-logo-svg { height: 22px !important; } .brand-subtitle { font-size: 7.5px !important; max-width: 145px !important; overflow: hidden; text-overflow: ellipsis; } }";
      document.head.appendChild(st);
    }

    /* 2. Hide mobile-only "Prev | Swipe Topics | Next" bar on desktop sidebar */
    var prevBtn = document.getElementById("modCarouselPrev");
    if (prevBtn && prevBtn.parentElement) {
      prevBtn.parentElement.classList.add("lg:hidden");
    }

    /* 3. Wrap stage renderer to swap congested accordions for one focused reading sheet */
    var prevStageRender = window.renderCircularZoomAndExpandableCards;
    if (typeof prevStageRender === "function") {
      window.renderCircularZoomAndExpandableCards = function () {
        prevStageRender();
        upgradeStageToFocusedReader();
      };
    }

    /* 4. Wrap inspector renderer to improve right-rail readability */
    var prevInspectorRender = window.renderNodeInspectorAndDrawer;
    if (typeof prevInspectorRender === "function") {
      window.renderNodeInspectorAndDrawer = function () {
        prevInspectorRender();
        upgradeRightHubTypography();
      };
    }

    if (typeof state !== "undefined" && state.moduleData) {
      window.renderCircularZoomAndExpandableCards();
      window.renderNodeInspectorAndDrawer();
    }
  });

  function upgradeStageToFocusedReader() {
    var canvas = document.getElementById("hotspotCanvas");
    var mod = typeof state !== "undefined" ? state.moduleData : null;
    if (!canvas || !mod) return;

    var levels = mod.scale_levels || [];
    var activeLvl = levels.find(function (l) { return l.level_id === state.activeScaleId; }) || levels[0];
    if (!activeLvl) return;

    var nodeIds = activeLvl.node_ids || activeLvl.hotspots || [];
    if (!nodeIds.length) return;

    if (!state.activeNodeId || nodeIds.indexOf(state.activeNodeId) === -1) {
      state.activeNodeId = nodeIds[0];
    }

    var activeIdx = Math.max(0, nodeIds.indexOf(state.activeNodeId));
    var node = mod.nodes && mod.nodes[state.activeNodeId];
    if (!node) return;

    /* Quiet down quick-selector pills under the SVG so prose stays the hero */
    var bioContainer = document.getElementById("bioRegionSvgContainer");
    if (bioContainer) {
      bioContainer.querySelectorAll("[data-bio-pill]").forEach(function (pill) {
        var isSelected = pill.dataset.bioPill === node.id;
        pill.className = isSelected
          ? "px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 transition shrink-0"
          : "px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-700 transition shrink-0";
      });
    }

    /* Locate either our existing reader container or the default accordion wrapper */
    var accordionWrap = document.getElementById("focusedReaderContainer") || canvas.querySelector(".w-full.mt-5.space-y-3");
    if (!accordionWrap) return;

    var agents = (mod.inhibitor_simulator && mod.inhibitor_simulator.agents) ? mod.inhibitor_simulator.agents : [];
    var activeAgent = agents.find(function (a) { return a.id === state.activeSimAgentId; });
    var isPerturbed = activeAgent && activeAgent.target_node === node.id;

    var tabsList = [
      { key: "mechanism", label: "Mechanism" },
      { key: "pathology", label: "Pathology & Clinical" },
      { key: "lab_workbench", label: "Lab Assays" }
    ];
    var activeTabKey = state.activeTabByNode[node.id] || "mechanism";
    if (!tabsList.some(function (t) { return t.key === activeTabKey; })) {
      activeTabKey = "mechanism";
    }

    var paragraphs = (node.tabs && node.tabs[activeTabKey]) ? node.tabs[activeTabKey] : ["No notes available for this section."];
    var metricsEntries = Object.entries(node.metrics || {});
    var scaleMetric = (activeLvl.scale_metric || "").split("(")[0].trim();

    var nextZoomLabel = "";
    if (node.next_zoom_target) {
      var tLvl = levels.find(function (l) { return l.level_id === node.next_zoom_target; });
      nextZoomLabel = (tLvl && tLvl.scale_metric) ? tLvl.scale_metric.split("(")[0].trim() : node.next_zoom_target;
    }

    var prevNodeId = activeIdx > 0 ? nodeIds[activeIdx - 1] : null;
    var nextNodeId = activeIdx < nodeIds.length - 1 ? nodeIds[activeIdx + 1] : null;

    var tabsHtml = tabsList.map(function (t) {
      var activeCls = activeTabKey === t.key ? "border-emerald-400 text-white" : "border-transparent text-slate-400 hover:text-slate-200";
      return '<button type="button" role="tab" data-reader-tab="' + t.key + '" class="pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap ' + activeCls + '">' + t.label + '</button>';
    }).join("");

    var proseHtml = paragraphs.map(function (p) {
      return '<p>' + formatRichText(p) + '</p>';
    }).join("");

    var metricsHtml = metricsEntries.length
      ? '<div class="pt-4 border-t border-slate-800/80"><div class="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-3">Key Quantitative Parameters</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">' +
        metricsEntries.map(function (entry) {
          return '<div class="border-l-2 border-emerald-500/50 pl-3 py-0.5"><div class="text-[10px] font-mono uppercase text-emerald-400/90 font-semibold">' + entry[0].replace(/_/g, " ") + '</div><div class="text-xs sm:text-[13px] text-slate-200 mt-0.5 leading-snug">' + formatRichText(String(entry[1])) + '</div></div>';
        }).join("") +
        '</div></div>'
      : "";

    accordionWrap.id = "focusedReaderContainer";
    accordionWrap.className = "w-full mt-4";
    accordionWrap.innerHTML =
      '<article data-card-node="' + node.id + '" class="rounded-2xl bg-slate-900/75 border border-slate-800/90 p-5 sm:p-7 space-y-5 text-left">' +
        '<div class="space-y-2">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<span class="text-[11px] font-mono uppercase tracking-wider text-emerald-400/90 font-semibold">Topic ' + (activeIdx + 1) + ' of ' + nodeIds.length + ' &middot; ' + (scaleMetric || activeLvl.name) + '</span>' +
            '<div class="flex items-center gap-2">' +
              (isPerturbed ? '<span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-700/60">Inhibited by ' + activeAgent.name + '</span>' : '') +
              (node.next_zoom_target ? '<button type="button" data-zoom-to="' + node.next_zoom_target + '" class="zoom-jump-chip text-xs font-medium text-sky-400 hover:text-sky-300 transition"><i class="fa-solid fa-magnifying-glass-plus mr-1"></i>Zoom to ' + nextZoomLabel + '</button>' : '') +
            '</div>' +
          '</div>' +
          '<h2 class="text-lg sm:text-xl font-bold text-white leading-snug tracking-tight">' + formatRichText(node.title) + '</h2>' +
          (node.subtitle ? '<p class="text-xs sm:text-sm text-slate-400 leading-relaxed">' + formatRichText(node.subtitle) + '</p>' : '') +
        '</div>' +
        '<div class="flex items-center gap-5 border-b border-slate-800 overflow-x-auto" role="tablist">' + tabsHtml + '</div>' +
        '<div class="space-y-4 text-sm sm:text-[15px] text-slate-200 leading-7 max-w-[70ch]">' + proseHtml + '</div>' +
        metricsHtml +
        '<div class="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" id="readerPrevTopicBtn" ' + (prevNodeId ? '' : 'disabled') + ' class="px-3 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-slate-300 disabled:opacity-35 disabled:cursor-not-allowed transition"><i class="fa-solid fa-arrow-left mr-1.5"></i>Previous</button>' +
            '<button type="button" id="readerNextTopicBtn" ' + (nextNodeId ? '' : 'disabled') + ' class="px-3 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed transition">Next Topic<i class="fa-solid fa-arrow-right ml-1.5"></i></button>' +
          '</div>' +
          '<button type="button" id="readerFullDrawerBtn" class="text-slate-400 hover:text-emerald-300 font-medium transition"><i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i>Full-Screen Notes</button>' +
        '</div>' +
      '</article>';

    accordionWrap.querySelectorAll("[data-reader-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.activeTabByNode[node.id] = btn.dataset.readerTab;
        state.activeDrawerTab = btn.dataset.readerTab;
        upgradeStageToFocusedReader();
        if (typeof typesetMath === "function") typesetMath();
      });
    });

    var prevTopicBtn = document.getElementById("readerPrevTopicBtn");
    if (prevTopicBtn) {
      prevTopicBtn.addEventListener("click", function () {
        if (!prevNodeId) return;
        state.activeNodeId = prevNodeId;
        window.renderCircularZoomAndExpandableCards();
        window.renderNodeInspectorAndDrawer();
        if (typeof typesetMath === "function") typesetMath();
      });
    }

    var nextTopicBtn = document.getElementById("readerNextTopicBtn");
    if (nextTopicBtn) {
      nextTopicBtn.addEventListener("click", function () {
        if (!nextNodeId) return;
        state.activeNodeId = nextNodeId;
        window.renderCircularZoomAndExpandableCards();
        window.renderNodeInspectorAndDrawer();
        if (typeof typesetMath === "function") typesetMath();
      });
    }

    accordionWrap.querySelectorAll(".zoom-jump-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        if (typeof switchScaleWithZoom === "function") switchScaleWithZoom(chip.dataset.zoomTo);
      });
    });

    var fullDrawerBtn = document.getElementById("readerFullDrawerBtn");
    if (fullDrawerBtn) {
      fullDrawerBtn.addEventListener("click", function () {
        if (typeof toggleStudyDrawer === "function") toggleStudyDrawer(true);
      });
    }
  }

  function upgradeRightHubTypography() {
    var inspector = document.getElementById("nodeInspectorContent");
    if (!inspector) return;
    inspector.querySelectorAll(".p-3.rounded-xl").forEach(function (box) {
      box.className = "p-3.5 rounded-xl bg-slate-950/60 border-l-2 border-amber-400/70 text-[13.5px] text-slate-200 leading-relaxed";
    });
  }
})();
