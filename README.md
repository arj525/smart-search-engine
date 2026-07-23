# SmartSearch AI - Information Retrieval & Similarity Analyzer

An advanced, high-performance information retrieval engine and document comparison tool. It utilizes a **native C++ core** to parse text, compute standard **TF-IDF token vector coordinates**, and rank similarities using **Cosine Similarity**, running alongside an **Express.js API server** and an interactive **glassmorphic dashboard**.

## Core Features
1. **Intelligent Document Search Console**: Search using natural language phrases. The search indexes are queried via vector cosine alignment and return ranked documents alongside highlighting snippets.
2. **Document Similarity & Plagiarism Detector**: Select any two documents to compute their cosine similarity. It highlights matching overlapping sentences using token-based **Jaccard Similarity** and maps out shared vocabulary weights.
3. **Step-by-Step NLP Visualizer**: Demonstrates the intermediate stages of query processing:
   - **Tokenization:** splitting characters by alphanumeric boundaries.
   - **Stop Word Removal:** filtering common noise terms.
   - **Text Stemming/Normalization:** reducing words to their base structures.
4. **Interactive Weight Explorers**: View computed Term Frequency (TF), Inverse Document Frequency (IDF), and TF-IDF scores for key terms in tables and bar charts.
5. **Collection Manager**: Drag-and-drop text file uploader that dynamically rebuilds the C++ vocabulary index.

## Technical Architecture
```
  [ Web Dashboard (HTML/CSS/JS) ]
                 |
             (REST API)
                 v
     [ Node.js/Express Server ]
                 |
      (Spawns Child Executable)
                 v
   [ Compiled C++ Search Engine ] <---> [ flat-file documents/ ]
```

- **Backend Logic:** C++17 ([search_engine.cpp](src/cpp/search_engine.cpp)).
- **Web API Router:** Express/Node.js ([server.js](src/server.js)).
- **Frontend Controller:** Vanilla JavaScript, HTML5, & Custom CSS ([src/public/](src/public/)).

---

## Quick Start (Run Locally)

### Prerequisites
- [Node.js](https://nodejs.org/) (v16+)
- [g++ Compiler](https://gcc.gnu.org/) (supporting C++17 filesystem, pre-configured in path environment)

### Installation
1. Clone the repository:
   ```bash
   git clone <your-repository-url>
   cd smart-search-engine
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Start the application:
   ```bash
   npm run dev
   ```
   *Note: The Node.js server will automatically detect and compile the C++ source code into a native executable at startup!*

4. Open your browser and navigate to:
   ```
   http://localhost:3000
   ```

---

## Technical Details

### TF-IDF Vectorization
The C++ core computes the Term Frequency ($TF$) and Inverse Document Frequency ($IDF$) using standard formulae:
$$TF(t, d) = \frac{\text{count}(t, d)}{\text{total terms in } d}$$

$$IDF(t) = \ln\left(\frac{1 + N}{1 + DF(t)}\right) + 1$$

Where $N$ is the number of documents in the corpus, and $DF(t)$ is the number of documents containing term $t$.

### Cosine Similarity
Rank scoring uses the dot product of normalized term vectors:
$$\text{Cosine Similarity}(Q, D) = \frac{\vec{Q} \cdot \vec{D}}{\|\vec{Q}\| \|\vec{D}\|} = \frac{\sum_{t \in Q \cap D} W(t, Q) W(t, D)}{\sqrt{\sum_{t \in Q} W(t, Q)^2} \sqrt{\sum_{t \in D} W(t, D)^2}}$$

### Plagiarism Detection (Jaccard Alignment)
Overlapping sentence detection splits sentences and computes the Jaccard similarity of their normalized non-stopword tokens:
$$J(A, B) = \frac{|A \cap B|}{|A \cup B|}$$
Sentences with alignment above 25% are flagged and displayed side-by-side.
