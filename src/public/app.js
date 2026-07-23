// Global State
let documentCollection = [];
let searchResultsData = null;
let selectedResultDoc = null;

// DOM Elements
const elements = {
  // Navigation
  tabs: document.querySelectorAll('.nav-tab'),
  panels: document.querySelectorAll('.tab-panel'),
  
  // Stats Header
  headerDocCount: document.getElementById('header-doc-count'),
  headerVocabSize: document.getElementById('header-vocab-size'),
  
  // Search Panel
  searchForm: document.getElementById('search-form'),
  searchQueryInput: document.getElementById('search-query-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  searchSubmitBtn: document.getElementById('search-submit-btn'),
  suggestionTags: document.querySelectorAll('.suggestion-tag'),
  searchWelcomeView: document.getElementById('search-welcome-view'),
  searchResultsDashboard: document.getElementById('search-results-dashboard'),
  resultsListContainer: document.getElementById('results-list-container'),
  resultsCount: document.getElementById('results-count'),
  
  // Welcome View stats
  welcomeDocCount: document.getElementById('welcome-doc-count'),
  welcomeVocabSize: document.getElementById('welcome-vocab-size'),
  welcomeIndexTime: document.getElementById('welcome-index-time'),
  
  // Metrics Panel
  metricTabs: document.querySelectorAll('.metric-tab'),
  metricPanels: document.querySelectorAll('.metric-panel'),
  nlpRawQuery: document.getElementById('nlp-raw-query'),
  nlpTokensList: document.getElementById('nlp-tokens-list'),
  nlpFilteredList: document.getElementById('nlp-filtered-list'),
  nlpNormalizedList: document.getElementById('nlp-normalized-list'),
  statsQueryTime: document.getElementById('stats-query-time'),
  statsIndexingTime: document.getElementById('stats-indexing-time'),
  
  // TF-IDF metrics subpanel
  tfidfDocTitle: document.getElementById('tfidf-doc-title'),
  tfidfPlaceholder: document.getElementById('tfidf-explorer-placeholder'),
  tfidfData: document.getElementById('tfidf-explorer-data'),
  tfidfTermsChart: document.getElementById('tfidf-terms-chart'),
  tfidfMatrixBody: document.getElementById('tfidf-matrix-body'),
  
  // Vector metrics subpanel
  vectorDocTitle: document.getElementById('vector-doc-title'),
  vectorPlaceholder: document.getElementById('vector-comparison-placeholder'),
  vectorData: document.getElementById('vector-comparison-data'),
  vectorSimilarityScore: document.getElementById('vector-similarity-score'),
  vectorDimensionsList: document.getElementById('vector-dimensions-list'),

  // Document Comparator Panel
  compareForm: document.getElementById('compare-form'),
  compareDocA: document.getElementById('compare-doc-a'),
  compareDocB: document.getElementById('compare-doc-b'),
  compareSubmitBtn: document.getElementById('compare-submit-btn'),
  compareEmptyState: document.getElementById('compare-empty-state'),
  compareResultsDashboard: document.getElementById('compare-results-dashboard'),
  compareGaugeBar: document.getElementById('compare-gauge-bar'),
  compareGaugeValue: document.getElementById('compare-gauge-value'),
  compareGaugeInterpretation: document.getElementById('compare-gauge-interpretation'),
  compareSharedTermsList: document.getElementById('compare-shared-terms-list'),
  overlapSentenceCount: document.getElementById('overlap-sentence-count'),
  compareOverlapsContainer: document.getElementById('compare-overlaps-container'),
  
  // Document Manager Panel
  docsListContainer: document.getElementById('docs-list-container'),
  refreshDocsBtn: document.getElementById('refresh-docs-btn'),
  uploadDocForm: document.getElementById('upload-doc-form'),
  uploadFileInput: document.getElementById('upload-file-input'),
  dropzoneTrigger: document.getElementById('dropzone-trigger'),
  selectedFileArea: document.getElementById('selected-file-area'),
  selectedFilename: document.getElementById('selected-file-name'),
  selectedFilesize: document.getElementById('selected-file-size'),
  btnCancelUpload: document.getElementById('btn-cancel-upload'),
  uploadSubmitBtn: document.getElementById('upload-submit-btn'),
  viewerDocSize: document.getElementById('viewer-doc-size'),
  viewerDocTitle: document.getElementById('viewer-document-title'),
  viewerDocBody: document.getElementById('viewer-document-body'),
  
  // Toast
  toast: document.getElementById('toast'),
  toastMessage: document.getElementById('toast-message')
};

// SVG Circle circumference for similarity gauge: 2 * pi * r = 2 * 3.14159 * 70 = 439.8
const GAUGE_CIRCUMFERENCE = 440;

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupGaugeCircle();
  setupEventListeners();
  loadDocuments(true); // Load docs and initialize counts
});

// Configure base properties of radial progress circle
function setupGaugeCircle() {
  if (elements.compareGaugeBar) {
    elements.compareGaugeBar.style.strokeDasharray = `${GAUGE_CIRCUMFERENCE} ${GAUGE_CIRCUMFERENCE}`;
    elements.compareGaugeBar.style.strokeDashoffset = GAUGE_CIRCUMFERENCE;
  }
}

// Event Listeners Configuration
function setupEventListeners() {
  // Navigation Tabs switching
  elements.tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      elements.tabs.forEach(t => t.classList.remove('active'));
      elements.panels.forEach(p => p.classList.remove('active'));
      
      tab.classList.add('active');
      const targetPanel = document.getElementById(tab.getAttribute('data-target'));
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

  // Metrics sub-tabs switching
  elements.metricTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      elements.metricTabs.forEach(t => t.classList.remove('active'));
      elements.metricPanels.forEach(p => p.classList.remove('active'));
      
      tab.classList.add('active');
      const targetPanel = document.getElementById(tab.getAttribute('data-metric-target'));
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

  // Search input events (show/hide clear button)
  elements.searchQueryInput.addEventListener('input', () => {
    elements.clearSearchBtn.style.display = elements.searchQueryInput.value.trim() !== '' ? 'block' : 'none';
  });

  // Clear search input
  elements.clearSearchBtn.addEventListener('click', () => {
    elements.searchQueryInput.value = '';
    elements.clearSearchBtn.style.display = 'none';
    elements.searchQueryInput.focus();
  });

  // Search recommendations tag click
  elements.suggestionTags.forEach(tag => {
    tag.addEventListener('click', () => {
      elements.searchQueryInput.value = tag.getAttribute('data-query');
      elements.clearSearchBtn.style.display = 'block';
      triggerSearch();
    });
  });

  // Submit Search Form
  elements.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    triggerSearch();
  });

  // Document Comparator Submit
  elements.compareForm.addEventListener('submit', (e) => {
    e.preventDefault();
    triggerCompare();
  });

  // Document Manager: Refresh list button
  elements.refreshDocsBtn.addEventListener('click', () => loadDocuments());

  // Document Manager: File Uploader dropzone interaction
  elements.dropzoneTrigger.addEventListener('click', () => {
    elements.uploadFileInput.click();
  });

  elements.uploadFileInput.addEventListener('change', handleFileSelect);

  // Drag over dropzone styling
  const dropzone = elements.uploadDocForm;
  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    }, false);
  });
  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    }, false);
  });
  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      elements.uploadFileInput.files = files;
      handleFileSelect();
    }
  });

  // Cancel file upload selection
  elements.btnCancelUpload.addEventListener('click', () => {
    elements.uploadFileInput.value = '';
    elements.selectedFileArea.style.display = 'none';
    elements.dropzoneTrigger.style.display = 'block';
    elements.uploadSubmitBtn.disabled = true;
  });

  // Upload Document form submit
  elements.uploadDocForm.addEventListener('submit', handleUploadSubmit);
}

// --- API ACTIONS ---

// Fetch documents metadata from server
async function loadDocuments(isInitialLoad = false) {
  try {
    const res = await fetch('/api/documents');
    const data = await res.json();
    
    if (data.error) {
      showToast(data.error, 'error');
      return;
    }

    documentCollection = data.documents;
    elements.headerDocCount.textContent = documentCollection.length;
    
    // Render list in document manager tab
    renderDocumentsList();

    // Populate comparison dropdown lists
    populateCompareDropdowns();
    
    // If initial load, trigger welcome stats fetch
    if (isInitialLoad) {
      initializeWelcomeStats();
    }
  } catch (err) {
    console.error(err);
    showToast('Failed to fetch documents from server.', 'error');
  }
}

// Trigger standard IR search
async function triggerSearch() {
  const query = elements.searchQueryInput.value.trim();
  if (query === '') return;

  elements.searchSubmitBtn.disabled = true;
  const spinner = elements.searchSubmitBtn.querySelector('.btn-spinner');
  const btnText = elements.searchSubmitBtn.querySelector('span');
  spinner.style.display = 'inline-block';
  btnText.textContent = 'Searching...';

  try {
    const res = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    
    const data = await res.json();
    
    if (data.error) {
      showToast(data.error, 'error');
      return;
    }

    searchResultsData = data;
    renderSearchResults();
    populateNlpPipeline(data.query_preprocessing, data.stats);
    
    elements.searchWelcomeView.style.display = 'none';
    elements.searchResultsDashboard.style.display = 'grid';

    if (data.results && data.results.length > 0) {
      selectResultCard(data.results[0].document);
    } else {
      clearMetricsPanel();
    }

    if (data.stats.vocabulary_size) {
      elements.headerVocabSize.textContent = data.stats.vocabulary_size;
    }

  } catch (err) {
    console.error(err);
    showToast('Failed to execute search engine query.', 'error');
  } finally {
    elements.searchSubmitBtn.disabled = false;
    spinner.style.display = 'none';
    btnText.textContent = 'Execute Search';
  }
}

// Trigger Document Comparison / Similarity Checker
async function triggerCompare() {
  const docA = elements.compareDocA.value;
  const docB = elements.compareDocB.value;

  if (!docA || !docB) {
    showToast('Please select two documents to compare.', 'error');
    return;
  }
  if (docA === docB) {
    showToast('Please select two DIFFERENT documents to compare.', 'error');
    return;
  }

  elements.compareSubmitBtn.disabled = true;
  const spinner = elements.compareSubmitBtn.querySelector('.btn-spinner');
  const btnText = elements.compareSubmitBtn.querySelector('span');
  spinner.style.display = 'inline-block';
  btnText.textContent = 'Comparing...';

  try {
    const res = await fetch('/api/compare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ docA, docB })
    });

    const data = await res.json();

    if (data.error) {
      showToast(data.error, 'error');
      return;
    }

    renderComparisonResults(data);
    elements.compareEmptyState.style.display = 'none';
    elements.compareResultsDashboard.style.display = 'grid';

  } catch (err) {
    console.error(err);
    showToast('Failed to compare documents.', 'error');
  } finally {
    elements.compareSubmitBtn.disabled = false;
    spinner.style.display = 'none';
    btnText.textContent = 'Compare Documents';
  }
}

// Upload file endpoint
async function handleUploadSubmit(e) {
  e.preventDefault();
  const file = elements.uploadFileInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('document', file);

  try {
    elements.uploadSubmitBtn.disabled = true;
    elements.uploadSubmitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Uploading & Indexing...';
    
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      body: formData
    });
    
    const data = await res.json();
    
    if (data.error) {
      showToast(data.error, 'error');
      return;
    }

    showToast(data.message, 'success');
    
    elements.uploadFileInput.value = '';
    elements.selectedFileArea.style.display = 'none';
    elements.dropzoneTrigger.style.display = 'block';
    
    await loadDocuments();
    initializeWelcomeStats();

  } catch (err) {
    console.error(err);
    showToast('Document upload failed.', 'error');
  } finally {
    elements.uploadSubmitBtn.disabled = false;
    elements.uploadSubmitBtn.innerHTML = '<i class="fa-solid fa-upload"></i> Upload & Re-Index';
  }
}

// Delete Document endpoint
async function deleteDocument(filename) {
  if (!confirm(`Are you sure you want to delete '${filename}'? This will trigger a complete index rebuild.`)) {
    return;
  }

  try {
    const res = await fetch(`/api/documents/${filename}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    
    if (data.error) {
      showToast(data.error, 'error');
      return;
    }

    showToast(data.message, 'success');
    
    if (elements.viewerDocTitle.textContent === filename) {
      elements.viewerDocTitle.textContent = 'No document selected';
      elements.viewerDocBody.innerHTML = '<p class="viewer-empty-msg">Click a document\'s "View Content" eye icon on the left to inspect its contents here.</p>';
      elements.viewerDocSize.textContent = '0 B';
    }

    await loadDocuments();
    initializeWelcomeStats();

  } catch (err) {
    console.error(err);
    showToast('Failed to delete document.', 'error');
  }
}

// Trigger initial startup stats fetch
async function initializeWelcomeStats() {
  try {
    const res = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'space' })
    });
    const data = await res.json();
    if (data.stats) {
      elements.headerVocabSize.textContent = data.stats.vocabulary_size;
      elements.welcomeDocCount.textContent = data.stats.total_documents;
      elements.welcomeVocabSize.textContent = data.stats.vocabulary_size;
      elements.welcomeIndexTime.textContent = data.stats.indexing_time_ms.toFixed(2) + ' ms';
    }
  } catch (err) {
    console.log('Error fetching initial welcome stats:', err);
  }
}

// --- RENDERING FUNCTIONS ---

// Render search results list
function renderSearchResults() {
  elements.resultsListContainer.innerHTML = '';
  const results = searchResultsData.results || [];
  elements.resultsCount.textContent = `Found ${results.length} ranked match${results.length !== 1 ? 'es' : ''}`;

  if (results.length === 0) {
    elements.resultsListContainer.innerHTML = `
      <div class="empty-state-card">
        <i class="fa-regular fa-folder-open"></i>
        <p>No matches found in the corpus. Try adjusting your search keywords!</p>
      </div>
    `;
    return;
  }

  results.forEach(res => {
    const isSelected = selectedResultDoc === res.document;
    const card = document.createElement('div');
    card.className = `result-card ${isSelected ? 'selected' : ''}`;
    card.setAttribute('data-doc', res.document);
    
    card.innerHTML = `
      <div class="card-header">
        <span class="doc-title"><i class="fa-regular fa-file-lines"></i> ${res.document}</span>
        <div class="score-badge-container">
          <span class="score-label">Sim Score</span>
          <span class="score-value">${res.score.toFixed(4)}</span>
        </div>
      </div>
      <p class="snippet-text">${res.snippet}</p>
    `;

    card.addEventListener('click', () => {
      selectResultCard(res.document);
    });

    elements.resultsListContainer.appendChild(card);
  });
}

// Select result card and populate visual metrics panels
function selectResultCard(filename) {
  selectedResultDoc = filename;
  
  document.querySelectorAll('.result-card').forEach(c => {
    if (c.getAttribute('data-doc') === filename) {
      c.classList.add('selected');
    } else {
      c.classList.remove('selected');
    }
  });

  const docResult = searchResultsData.results.find(r => r.document === filename);
  if (!docResult) return;

  // 1. Populate TF-IDF Panel
  elements.tfidfDocTitle.textContent = `Term Weights: ${filename}`;
  elements.tfidfPlaceholder.style.display = 'none';
  elements.tfidfData.style.display = 'block';

  // Render TF-IDF Bar Chart
  elements.tfidfTermsChart.innerHTML = '';
  const maxTfidf = Math.max(...docResult.top_terms.map(t => t.tfidf), 0.0001);

  docResult.top_terms.forEach(termObj => {
    const pct = (termObj.tfidf / maxTfidf) * 100;
    const chartRow = document.createElement('div');
    chartRow.className = 'chart-row';
    chartRow.innerHTML = `
      <div class="chart-label-area">
        <span class="chart-term">${termObj.term}</span>
        <span class="chart-score">${termObj.tfidf.toFixed(4)}</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: 0%"></div>
      </div>
    `;
    elements.tfidfTermsChart.appendChild(chartRow);
    
    setTimeout(() => {
      const fill = chartRow.querySelector('.bar-fill');
      if (fill) fill.style.width = `${pct}%`;
    }, 50);
  });

  // Render Term details Matrix Table
  elements.tfidfMatrixBody.innerHTML = '';
  docResult.top_terms.forEach(termObj => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td style="font-weight:600; color:var(--text-primary);">${termObj.term}</td>
      <td>${termObj.tf.toFixed(4)}</td>
      <td>${termObj.idf.toFixed(4)}</td>
      <td style="color:var(--accent-cyan); font-weight:700;">${termObj.tfidf.toFixed(4)}</td>
    `;
    elements.tfidfMatrixBody.appendChild(row);
  });

  // 2. Populate Vector Comparison Panel
  elements.vectorDocTitle.textContent = `Vector Match: ${filename}`;
  elements.vectorPlaceholder.style.display = 'none';
  elements.vectorData.style.display = 'block';
  elements.vectorSimilarityScore.textContent = docResult.score.toFixed(6);

  // Render Vector Dimensions List
  elements.vectorDimensionsList.innerHTML = '';
  
  let maxCompVal = 0.0001;
  docResult.query_vector_comparison.forEach(c => {
    if (c.query_tfidf > maxCompVal) maxCompVal = c.query_tfidf;
    if (c.doc_tfidf > maxCompVal) maxCompVal = c.doc_tfidf;
  });

  docResult.query_vector_comparison.forEach(comp => {
    const queryPct = (comp.query_tfidf / maxCompVal) * 100;
    const docPct = (comp.doc_tfidf / maxCompVal) * 100;

    const row = document.createElement('div');
    row.className = 'dimension-row';
    row.innerHTML = `
      <span class="dim-label">${comp.term}</span>
      <div class="dim-comparison-bar">
        <div class="bar-bar">
          <div class="comp-bar-track">
            <div class="comp-bar-fill-query" style="width: 0%"></div>
          </div>
          <span class="dim-score-label" title="Query tf-idf weight">${comp.query_tfidf.toFixed(3)}</span>
        </div>
        <div class="bar-bar">
          <div class="comp-bar-track">
            <div class="comp-bar-fill-doc" style="width: 0%"></div>
          </div>
          <span class="dim-score-label" title="Doc tf-idf weight">${comp.doc_tfidf.toFixed(3)}</span>
        </div>
      </div>
    `;
    elements.vectorDimensionsList.appendChild(row);

    setTimeout(() => {
      const qFill = row.querySelector('.comp-bar-fill-query');
      const dFill = row.querySelector('.comp-bar-fill-doc');
      if (qFill) qFill.style.width = `${queryPct}%`;
      if (dFill) dFill.style.width = `${docPct}%`;
    }, 50);
  });

  const legend = document.createElement('div');
  legend.className = 'dim-comparison-legend';
  legend.innerHTML = `
    <div class="legend-item"><span class="legend-dot query"></span> Query Vector weight</div>
    <div class="legend-item"><span class="legend-dot doc"></span> Doc Vector weight</div>
  `;
  elements.vectorDimensionsList.appendChild(legend);
}

// Populate NLP preprocessing steps in console logs
function populateNlpPipeline(nlpData, stats) {
  elements.nlpRawQuery.textContent = `"${nlpData.raw}"`;
  
  elements.statsQueryTime.textContent = stats.query_time_ms.toFixed(2) + ' ms';
  elements.statsIndexingTime.textContent = stats.indexing_time_ms.toFixed(2) + ' ms';

  // Render tokens
  elements.nlpTokensList.innerHTML = '';
  if (nlpData.tokens.length === 0) {
    elements.nlpTokensList.innerHTML = '<span style="color:var(--text-muted); font-size:11px;">(No tokens extracted)</span>';
  } else {
    nlpData.tokens.forEach(t => {
      const tag = document.createElement('span');
      tag.className = 'nlp-tag';
      tag.textContent = t;
      elements.nlpTokensList.appendChild(tag);
    });
  }

  // Render stop words filtered
  elements.nlpFilteredList.innerHTML = '';
  if (nlpData.stop_words_removed.length === 0) {
    elements.nlpFilteredList.innerHTML = '<span style="color:var(--text-muted); font-size:11px;">(All terms removed or query empty)</span>';
  } else {
    nlpData.stop_words_removed.forEach(t => {
      const tag = document.createElement('span');
      tag.className = 'nlp-tag';
      tag.textContent = t;
      elements.nlpFilteredList.appendChild(tag);
    });
  }

  // Render normalization/stemming results
  elements.nlpNormalizedList.innerHTML = '';
  if (nlpData.normalized.length === 0) {
    elements.nlpNormalizedList.innerHTML = '<span style="color:var(--text-muted); font-size:11px;">(No stems calculated)</span>';
  } else {
    nlpData.normalized.forEach(t => {
      const tag = document.createElement('span');
      tag.className = 'nlp-tag';
      tag.style.background = 'rgba(6, 182, 212, 0.08)';
      tag.style.borderColor = 'rgba(6, 182, 212, 0.2)';
      tag.style.color = '#22d3ee';
      tag.textContent = t;
      elements.nlpNormalizedList.appendChild(tag);
    });
  }
}

// Render Document Comparison Results
function renderComparisonResults(data) {
  // 1. Update similarity radial gauge
  const similarityScore = data.similarity || 0.0;
  const percentScore = Math.round(similarityScore * 100);
  
  // Animate SVG circle
  const dashOffset = GAUGE_CIRCUMFERENCE - (similarityScore * GAUGE_CIRCUMFERENCE);
  elements.compareGaugeBar.style.strokeDashoffset = dashOffset;
  elements.compareGaugeValue.textContent = `${percentScore}%`;

  // Update interpretation text & color
  let interpretation = '';
  let interpretColor = 'var(--text-secondary)';
  if (similarityScore > 0.95) {
    interpretation = 'Identical Duplication';
    interpretColor = 'var(--danger)';
  } else if (similarityScore > 0.70) {
    interpretation = 'High Similarity / Plagiarized';
    interpretColor = 'var(--danger)';
  } else if (similarityScore > 0.40) {
    interpretation = 'Moderate Similarity';
    interpretColor = 'var(--warning)';
  } else if (similarityScore > 0.10) {
    interpretation = 'Low Similarity';
    interpretColor = 'var(--accent-cyan)';
  } else {
    interpretation = 'Independent Content (Unrelated)';
    interpretColor = 'var(--success)';
  }
  elements.compareGaugeInterpretation.textContent = interpretation;
  elements.compareGaugeInterpretation.style.color = interpretColor;
  elements.compareGaugeInterpretation.style.borderColor = similarityScore > 0.40 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255,255,255,0.06)';

  // 2. Render Shared Terms Weights comparison
  elements.compareSharedTermsList.innerHTML = '';
  const shared = data.shared_terms || [];

  if (shared.length === 0) {
    elements.compareSharedTermsList.innerHTML = `
      <div style="text-align:center; padding: 20px 0; color:var(--text-muted); font-size:12px;">
        No shared terms found (excluding stop words).
      </div>
    `;
  } else {
    // Find max score in shared dimensions to scale bars
    let maxSharedVal = 0.0001;
    shared.forEach(s => {
      if (s.valA > maxSharedVal) maxSharedVal = s.valA;
      if (s.valB > maxSharedVal) maxSharedVal = s.valB;
    });

    shared.forEach(item => {
      const pctA = (item.valA / maxSharedVal) * 100;
      const pctB = (item.valB / maxSharedVal) * 100;

      const row = document.createElement('div');
      row.className = 'shared-term-row';
      row.innerHTML = `
        <div class="shared-term-label">
          <span class="shared-term-name">${item.term}</span>
          <span class="shared-term-scores">
            A: <span class="val-a">${item.valA.toFixed(3)}</span> | 
            B: <span class="val-b">${item.valB.toFixed(3)}</span>
          </span>
        </div>
        <div class="compare-double-bar">
          <div class="compare-bar-track">
            <div class="compare-bar-fill-a" style="width: 0%"></div>
          </div>
          <div class="compare-bar-track">
            <div class="compare-bar-fill-b" style="width: 0%"></div>
          </div>
        </div>
      `;
      elements.compareSharedTermsList.appendChild(row);

      setTimeout(() => {
        const fillA = row.querySelector('.compare-bar-fill-a');
        const fillB = row.querySelector('.compare-bar-fill-b');
        if (fillA) fillA.style.width = `${pctA}%`;
        if (fillB) fillB.style.width = `${pctB}%`;
      }, 50);
    });
  }

  // 3. Render Overlapping Sentences
  elements.compareOverlapsContainer.innerHTML = '';
  const overlaps = data.overlapping_sentences || [];
  elements.overlapSentenceCount.textContent = `${overlaps.length} segment${overlaps.length !== 1 ? 's' : ''}`;

  if (overlaps.length === 0) {
    elements.compareOverlapsContainer.innerHTML = `
      <div class="empty-state-card">
        <i class="fa-regular fa-circle-check" style="color:var(--success);"></i>
        <p style="color:var(--text-secondary);">No duplicate or highly matching sentence segments detected!</p>
      </div>
    `;
    return;
  }

  overlaps.forEach((overlap, idx) => {
    const pctMatch = Math.round(overlap.overlap_score * 100);
    const card = document.createElement('div');
    card.className = 'overlap-card';
    card.innerHTML = `
      <div class="overlap-card-header">
        <span class="overlap-tag">Overlap Segment #${idx + 1}</span>
        <span class="overlap-match-score">${pctMatch}% Alignment</span>
      </div>
      <div class="overlap-texts-grid">
        <div class="overlap-box box-a" title="Sentence in ${data.fileA}">${overlap.sentA}</div>
        <div class="overlap-box box-b" title="Sentence in ${data.fileB}">${overlap.sentB}</div>
      </div>
    `;
    elements.compareOverlapsContainer.appendChild(card);
  });
}

// Clear metrics visual panels
function clearMetricsPanel() {
  elements.tfidfDocTitle.textContent = 'Select a document card on the left';
  elements.tfidfPlaceholder.style.display = 'flex';
  elements.tfidfData.style.display = 'none';

  elements.vectorDocTitle.textContent = 'Selected Document Vector Match';
  elements.vectorPlaceholder.style.display = 'flex';
  elements.vectorData.style.display = 'none';
}

// Populate document comparator selections lists
function populateCompareDropdowns() {
  const currentValA = elements.compareDocA.value;
  const currentValB = elements.compareDocB.value;

  elements.compareDocA.innerHTML = '<option value="" disabled selected>Select Document A...</option>';
  elements.compareDocB.innerHTML = '<option value="" disabled selected>Select Document B...</option>';

  documentCollection.forEach(doc => {
    const optA = document.createElement('option');
    optA.value = doc.name;
    optA.textContent = doc.name;
    elements.compareDocA.appendChild(optA);

    const optB = document.createElement('option');
    optB.value = doc.name;
    optB.textContent = doc.name;
    elements.compareDocB.appendChild(optB);
  });

  // Restore selections if valid
  if (currentValA && documentCollection.some(d => d.name === currentValA)) {
    elements.compareDocA.value = currentValA;
  }
  if (currentValB && documentCollection.some(d => d.name === currentValB)) {
    elements.compareDocB.value = currentValB;
  }
}

// Render Document collection in Document Manager tab
function renderDocumentsList() {
  elements.docsListContainer.innerHTML = '';

  if (documentCollection.length === 0) {
    elements.docsListContainer.innerHTML = `
      <div class="empty-state-card" style="grid-column: 1 / -1;">
        <i class="fa-regular fa-folder-open"></i>
        <p>No documents indexed. Upload a .txt file on the right to build your corpus.</p>
      </div>
    `;
    return;
  }

  documentCollection.forEach(doc => {
    const card = document.createElement('div');
    card.className = 'doc-item-card';
    
    const dateStr = new Date(doc.updatedAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const kbSize = (doc.size / 1024).toFixed(1) + ' KB';

    card.innerHTML = `
      <div class="doc-item-meta">
        <span class="doc-item-title"><i class="fa-regular fa-file-lines"></i> ${doc.name}</span>
        <div class="doc-item-actions">
          <button class="btn btn-secondary btn-sm btn-view-doc" title="View Contents">
            <i class="fa-regular fa-eye"></i> View Content
          </button>
          <button class="btn-danger-icon btn-delete-doc" title="Delete Document">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
      <p class="doc-item-preview">${doc.preview}</p>
      <div class="doc-item-footer">
        <span>Size: ${kbSize}</span>
        <span>Modified: ${dateStr}</span>
      </div>
    `;

    card.querySelector('.btn-view-doc').addEventListener('click', () => {
      elements.viewerDocTitle.textContent = doc.name;
      elements.viewerDocBody.textContent = doc.content;
      elements.viewerDocSize.textContent = kbSize;
      
      if (window.innerWidth <= 1024) {
        elements.viewerDocTitle.scrollIntoView({ behavior: 'smooth' });
      }
    });

    card.querySelector('.btn-delete-doc').addEventListener('click', () => {
      deleteDocument(doc.name);
    });

    elements.docsListContainer.appendChild(card);
  });
}

// --- DND / UPLOAD HELPERS ---

function handleFileSelect() {
  const file = elements.uploadFileInput.files[0];
  if (!file) return;

  if (!file.name.endsWith('.txt')) {
    showToast('Invalid file format. Only .txt files are allowed.', 'error');
    elements.uploadFileInput.value = '';
    return;
  }

  const kbSize = (file.size / 1024).toFixed(1) + ' KB';
  elements.selectedFilename.textContent = file.name;
  elements.selectedFilesize.textContent = kbSize;
  
  elements.dropzoneTrigger.style.display = 'none';
  elements.selectedFileArea.style.display = 'flex';
  elements.uploadSubmitBtn.disabled = false;
}

function showToast(message, type = 'success') {
  elements.toastMessage.textContent = message;
  elements.toast.className = `toast show ${type}`;
  
  const icon = elements.toast.querySelector('.toast-icon');
  if (type === 'success') {
    icon.className = 'fa-solid fa-circle-check toast-icon';
  } else {
    icon.className = 'fa-solid fa-circle-exclamation toast-icon';
  }

  setTimeout(() => {
    elements.toast.classList.remove('show');
  }, 4000);
}
