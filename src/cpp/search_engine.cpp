#include <iostream>
#include <fstream>
#include <sstream>
#include <vector>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <cmath>
#include <algorithm>
#include <iomanip>
#include <chrono>
#include <filesystem>
#include <cctype>

using namespace std;
namespace fs = std::filesystem;

// A robust set of standard English stop words
const unordered_set<string> STOP_WORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "arent", "as", "at",
    "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", "cant", "cannot", "could",
    "couldnt", "did", "didnt", "do", "does", "doesnt", "doing", "dont", "down", "during", "each", "few", "for", "from",
    "further", "had", "hadnt", "has", "hasnt", "have", "havent", "having", "he", "hed", "hell", "hes", "her", "here",
    "heres", "hers", "herself", "him", "himself", "his", "how", "hows", "i", "id", "ill", "im", "ive", "if", "in",
    "into", "is", "isnt", "it", "its", "itself", "lets", "me", "more", "most", "mustnt", "my", "myself", "no", "nor",
    "not", "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves", "out", "over", "own",
    "same", "shant", "she", "shed", "shell", "shes", "should", "shouldnt", "so", "some", "such", "than", "that",
    "thats", "the", "their", "theirs", "them", "themselves", "then", "there", "theres", "these", "they", "theyd",
    "theyll", "theyre", "theyve", "this", "those", "through", "to", "too", "under", "until", "up", "very", "was",
    "wasnt", "we", "wed", "well", "were", "weve", "werent", "what", "whats", "when", "whens", "where", "wheres",
    "which", "while", "who", "whos", "whom", "why", "whys", "with", "wont", "would", "wouldnt", "you", "youd",
    "youll", "youre", "youve", "your", "yours", "yourself", "yourselves"
};

// Helper function to clean and escape JSON strings
string escape_json(const string &s) {
    ostringstream o;
    for (char c : s) {
        if (c == '"') o << "\\\"";
        else if (c == '\\') o << "\\\\";
        else if (c == '\b') o << "\\b";
        else if (c == '\f') o << "\\f";
        else if (c == '\n') o << "\\n";
        else if (c == '\r') o << "\\r";
        else if (c == '\t') o << "\\t";
        else if ((unsigned char)c < 32) {
            o << "\\u" << hex << setw(4) << setfill('0') << (int)c;
        } else {
            o << c;
        }
    }
    return o.str();
}

// Simple rule-based Stemmer for Text Normalization
string normalize_token(string token) {
    transform(token.begin(), token.end(), token.begin(), [](unsigned char c) { return tolower(c); });
    
    if (token.length() <= 2) return token;
    
    if (token.length() > 4 && token.substr(token.length() - 3) == "ies") {
        return token.substr(0, token.length() - 3) + "y";
    }
    if (token.length() > 4 && token.substr(token.length() - 3) == "ing") {
        return token.substr(0, token.length() - 3);
    }
    if (token.length() > 4 && token.substr(token.length() - 2) == "ed") {
        return token.substr(0, token.length() - 2);
    }
    if (token.length() > 3 && token.substr(token.length() - 2) == "es") {
        return token.substr(0, token.length() - 2);
    }
    if (token.length() > 2 && token.back() == 's' && token[token.length() - 2] != 's') {
        return token.substr(0, token.length() - 1);
    }
    
    return token;
}

// Tokenize text into words, removing punctuation
vector<string> tokenize(const string &text) {
    vector<string> tokens;
    string current = "";
    for (char c : text) {
        if (isalnum((unsigned char)c)) {
            current += tolower(c);
        } else {
            if (!current.empty()) {
                tokens.push_back(current);
                current = "";
            }
        }
    }
    if (!current.empty()) {
        tokens.push_back(current);
    }
    return tokens;
}

// Split content into clean sentences
vector<string> split_sentences(const string &content) {
    vector<string> sentences;
    string current_sentence = "";
    for (size_t i = 0; i < content.length(); i++) {
        char c = content[i];
        current_sentence += c;
        if (c == '.' || c == '!' || c == '?' || c == '\n') {
            size_t first = current_sentence.find_first_not_of(" \t\r\n");
            if (first != string::npos) {
                string trimmed = current_sentence.substr(first);
                if (trimmed.length() > 5) {
                    sentences.push_back(trimmed);
                }
            }
            current_sentence = "";
        }
    }
    if (!current_sentence.empty()) {
        size_t first = current_sentence.find_first_not_of(" \t\r\n");
        if (first != string::npos) {
            sentences.push_back(current_sentence.substr(first));
        }
    }
    return sentences;
}

// Compute sentence overlap score (Jaccard similarity of normalized non-stopword tokens)
double compute_sentence_overlap(const string &sentA, const string &sentB) {
    vector<string> tokensA = tokenize(sentA);
    vector<string> tokensB = tokenize(sentB);
    
    unordered_set<string> setA, setB;
    for (const string &t : tokensA) {
        if (STOP_WORDS.find(t) == STOP_WORDS.end()) {
            setA.insert(normalize_token(t));
        }
    }
    for (const string &t : tokensB) {
        if (STOP_WORDS.find(t) == STOP_WORDS.end()) {
            setB.insert(normalize_token(t));
        }
    }
    
    if (setA.empty() || setB.empty()) return 0.0;
    
    int intersection_size = 0;
    for (const string &term : setA) {
        if (setB.find(term) != setB.end()) {
            intersection_size++;
        }
    }
    
    int union_size = setA.size() + setB.size() - intersection_size;
    return (double)intersection_size / union_size;
}

// Document Structure
struct Document {
    string filename;
    string path;
    string original_content;
    vector<string> raw_tokens;
    vector<string> clean_tokens;
    vector<string> normalized_tokens;
    unordered_map<string, int> term_frequencies;
    unordered_map<string, double> tf_idf_vector;
    int total_words = 0;
};

int main(int argc, char *argv[]) {
    auto start_total = chrono::high_resolution_clock::now();
    
    string query = "";
    string doc_dir = "documents";
    string compare_file_a = "";
    string compare_file_b = "";
    bool compare_mode = false;
    
    // Command line parsing
    for (int i = 1; i < argc; i++) {
        string arg = argv[i];
        if (arg == "--search" && i + 1 < argc) {
            query = argv[++i];
        } else if (arg == "--dir" && i + 1 < argc) {
            doc_dir = argv[++i];
        } else if (arg == "--compare" && i + 2 < argc) {
            compare_file_a = argv[++i];
            compare_file_b = argv[++i];
            compare_mode = true;
        }
    }
    
    // Read all documents and index them
    auto start_indexing = chrono::high_resolution_clock::now();
    vector<Document> documents;
    unordered_map<string, int> document_frequency;
    unordered_set<string> vocabulary;
    
    if (!fs::exists(doc_dir)) {
        cout << "{\"error\": \"Documents directory '" << escape_json(doc_dir) << "' does not exist.\"}" << endl;
        return 1;
    }
    
    for (const auto &entry : fs::directory_iterator(doc_dir)) {
        if (entry.is_regular_file() && entry.path().extension() == ".txt") {
            ifstream file(entry.path());
            if (!file.is_open()) continue;
            
            stringstream buffer;
            buffer << file.rdbuf();
            string content = buffer.str();
            file.close();
            
            Document doc;
            doc.filename = entry.path().filename().string();
            doc.path = entry.path().string();
            doc.original_content = content;
            doc.raw_tokens = tokenize(content);
            
            unordered_set<string> unique_terms_in_doc;
            for (const string &t : doc.raw_tokens) {
                if (STOP_WORDS.find(t) == STOP_WORDS.end()) {
                    doc.clean_tokens.push_back(t);
                    string norm = normalize_token(t);
                    doc.normalized_tokens.push_back(norm);
                    doc.term_frequencies[norm]++;
                    unique_terms_in_doc.insert(norm);
                    vocabulary.insert(norm);
                }
            }
            doc.total_words = doc.normalized_tokens.size();
            
            for (const string &t : unique_terms_in_doc) {
                document_frequency[t]++;
            }
            
            documents.push_back(doc);
        }
    }
    
    int num_docs = documents.size();
    
    // Compute TF-IDF for all documents
    for (auto &doc : documents) {
        for (auto const& [term, count] : doc.term_frequencies) {
            double tf = (double)count / doc.total_words;
            double idf = log((1.0 + num_docs) / (1.0 + document_frequency[term])) + 1.0;
            doc.tf_idf_vector[term] = tf * idf;
        }
    }
    
    auto end_indexing = chrono::high_resolution_clock::now();
    chrono::duration<double, milli> indexing_time = end_indexing - start_indexing;
    
    // ================= DUAL MODE RUNNER =================
    if (compare_mode) {
        // Document-to-Document comparison mode
        auto start_compare = chrono::high_resolution_clock::now();
        
        const Document *docA = nullptr;
        const Document *docB = nullptr;
        
        for (const auto &doc : documents) {
            if (doc.filename == compare_file_a) docA = &doc;
            if (doc.filename == compare_file_b) docB = &doc;
        }
        
        if (!docA || !docB) {
            cout << "{\"error\": \"One or both comparison files could not be found in the index.\"}" << endl;
            return 1;
        }
        
        // Calculate similarity
        double dot_product = 0.0;
        double normA_sq = 0.0;
        double normB_sq = 0.0;
        
        for (auto const& [term, weight] : docA->tf_idf_vector) {
            normA_sq += weight * weight;
        }
        for (auto const& [term, weight] : docB->tf_idf_vector) {
            normB_sq += weight * weight;
        }
        
        vector<pair<string, pair<double, double>>> shared_dimension_scores;
        for (auto const& [term, weightA] : docA->tf_idf_vector) {
            auto it = docB->tf_idf_vector.find(term);
            if (it != docB->tf_idf_vector.end()) {
                double weightB = it->second;
                dot_product += weightA * weightB;
                shared_dimension_scores.push_back({term, {weightA, weightB}});
            }
        }
        
        double normA = sqrt(normA_sq);
        double normB = sqrt(normB_sq);
        double similarity = 0.0;
        if (normA > 0 && normB > 0) {
            similarity = dot_product / (normA * normB);
        }
        
        // Sort shared terms by absolute matching strength (product of weights)
        sort(shared_dimension_scores.begin(), shared_dimension_scores.end(), 
             [](const pair<string, pair<double, double>> &a, const pair<string, pair<double, double>> &b) {
                 return (a.second.first * a.second.second) > (b.second.first * b.second.second);
             });
        
        // Find overlapping sentences
        vector<string> sentencesA = split_sentences(docA->original_content);
        vector<string> sentencesB = split_sentences(docB->original_content);
        
        struct OverlapSentence {
            string sentA;
            string sentB;
            double score;
        };
        vector<OverlapSentence> overlaps;
        
        for (const string &sA : sentencesA) {
            double best_score = 0.0;
            string best_match = "";
            for (const string &sB : sentencesB) {
                double score = compute_sentence_overlap(sA, sB);
                if (score > best_score) {
                    best_score = score;
                    best_match = sB;
                }
            }
            // Threshold of 25% overlap to be considered matching/similar
            if (best_score >= 0.25) {
                overlaps.push_back({sA, best_match, best_score});
            }
        }
        
        // Sort sentence overlaps by score descending
        sort(overlaps.begin(), overlaps.end(), [](const OverlapSentence &a, const OverlapSentence &b) {
            return a.score > b.score;
        });
        
        auto end_compare = chrono::high_resolution_clock::now();
        chrono::duration<double, milli> compare_time = end_compare - start_compare;
        
        // Output JSON comparison results
        cout << "{" << endl;
        cout << "  \"mode\": \"compare\"," << endl;
        cout << "  \"fileA\": \"" << escape_json(docA->filename) << "\"," << endl;
        cout << "  \"fileB\": \"" << escape_json(docB->filename) << "\"," << endl;
        cout << "  \"similarity\": " << similarity << "," << endl;
        
        cout << "  \"shared_terms\": [" << endl;
        for (size_t i = 0; i < min(shared_dimension_scores.size(), (size_t)10); i++) {
            const auto &item = shared_dimension_scores[i];
            cout << "    {\"term\": \"" << escape_json(item.first) 
                 << "\", \"valA\": " << item.second.first 
                 << ", \"valB\": " << item.second.second << "}" 
                 << (i + 1 < min(shared_dimension_scores.size(), (size_t)10) ? "," : "") << endl;
        }
        cout << "  ]," << endl;
        
        cout << "  \"overlapping_sentences\": [" << endl;
        for (size_t i = 0; i < min(overlaps.size(), (size_t)6); i++) {
            const auto &o = overlaps[i];
            cout << "    {\"sentA\": \"" << escape_json(o.sentA) 
                 << "\", \"sentB\": \"" << escape_json(o.sentB) 
                 << "\", \"overlap_score\": " << o.score << "}" 
                 << (i + 1 < min(overlaps.size(), (size_t)6) ? "," : "") << endl;
        }
        cout << "  ]," << endl;
        
        cout << "  \"stats\": {" << endl;
        cout << "    \"indexing_time_ms\": " << indexing_time.count() << "," << endl;
        cout << "    \"compare_time_ms\": " << compare_time.count() << "," << endl;
        cout << "    \"total_time_ms\": " << (indexing_time + compare_time).count() << endl;
        cout << "  }" << endl;
        cout << "}" << endl;
        
    } else {
        // Standard Search Mode
        auto start_query = chrono::high_resolution_clock::now();
        
        vector<string> query_raw_tokens = tokenize(query);
        vector<string> query_stop_words_removed;
        vector<string> query_normalized;
        unordered_map<string, int> query_term_counts;
        
        for (const string &t : query_raw_tokens) {
            if (STOP_WORDS.find(t) == STOP_WORDS.end()) {
                query_stop_words_removed.push_back(t);
                string norm = normalize_token(t);
                query_normalized.push_back(norm);
                query_term_counts[norm]++;
            }
        }
        
        unordered_map<string, double> query_vector;
        double query_norm_sq = 0.0;
        int query_total_words = query_normalized.size();
        
        for (auto const& [term, count] : query_term_counts) {
            double tf = (double)count / (query_total_words > 0 ? query_total_words : 1);
            double idf = 0.0;
            if (document_frequency.find(term) != document_frequency.end()) {
                idf = log((1.0 + num_docs) / (1.0 + document_frequency[term])) + 1.0;
            }
            double tfidf = tf * idf;
            query_vector[term] = tfidf;
            query_norm_sq += tfidf * tfidf;
        }
        double query_norm = sqrt(query_norm_sq);
        
        struct SearchResult {
            string filename;
            double score;
            string snippet;
            vector<pair<string, double>> top_terms;
            vector<tuple<string, double, double>> term_comparison;
        };
        
        vector<SearchResult> results;
        
        for (const auto &doc : documents) {
            double dot_product = 0.0;
            double doc_norm_sq = 0.0;
            
            for (auto const& [term, weight] : doc.tf_idf_vector) {
                doc_norm_sq += weight * weight;
            }
            double doc_norm = sqrt(doc_norm_sq);
            
            vector<tuple<string, double, double>> term_comparison;
            for (auto const& [term, q_weight] : query_vector) {
                double doc_weight = 0.0;
                auto it = doc.tf_idf_vector.find(term);
                if (it != doc.tf_idf_vector.end()) {
                    doc_weight = it->second;
                    dot_product += q_weight * doc_weight;
                }
                term_comparison.push_back({term, q_weight, doc_weight});
            }
            
            double similarity = 0.0;
            if (query_norm > 0 && doc_norm > 0) {
                similarity = dot_product / (query_norm * doc_norm);
            }
            
            vector<pair<string, double>> sorted_terms(doc.tf_idf_vector.begin(), doc.tf_idf_vector.end());
            sort(sorted_terms.begin(), sorted_terms.end(), [](const pair<string, double> &a, const pair<string, double> &b) {
                return a.second > b.second;
            });
            
            vector<pair<string, double>> top_terms;
            for (size_t i = 0; i < min(sorted_terms.size(), (size_t)8); i++) {
                top_terms.push_back(sorted_terms[i]);
            }
            
            // Sentence Match for snippet
            vector<string> sentences = split_sentences(doc.original_content);
            string best_sentence = "";
            int max_matches = -1;
            
            for (const string &sentence : sentences) {
                vector<string> s_tokens = tokenize(sentence);
                int matches = 0;
                for (const string &s_tok : s_tokens) {
                    string s_norm = normalize_token(s_tok);
                    if (query_term_counts.find(s_norm) != query_term_counts.end()) {
                        matches++;
                    }
                }
                if (matches > max_matches) {
                    max_matches = matches;
                    best_sentence = sentence;
                }
            }
            
            if (best_sentence.empty() && !sentences.empty()) {
                best_sentence = sentences[0];
            } else if (best_sentence.empty()) {
                best_sentence = doc.original_content.substr(0, min(doc.original_content.length(), (size_t)150)) + "...";
            }
            
            // Highlight terms
            string highlighted_sentence = "";
            string word = "";
            for (size_t i = 0; i < best_sentence.length(); i++) {
                char c = best_sentence[i];
                if (isalnum((unsigned char)c)) {
                    word += c;
                } else {
                    if (!word.empty()) {
                        string norm_word = normalize_token(word);
                        if (query_term_counts.find(norm_word) != query_term_counts.end()) {
                            highlighted_sentence += "<mark class=\"highlight\">" + word + "</mark>";
                        } else {
                            highlighted_sentence += word;
                        }
                        word = "";
                    }
                    highlighted_sentence += c;
                }
            }
            if (!word.empty()) {
                string norm_word = normalize_token(word);
                if (query_term_counts.find(norm_word) != query_term_counts.end()) {
                    highlighted_sentence += "<mark class=\"highlight\">" + word + "</mark>";
                } else {
                    highlighted_sentence += word;
                }
            }
            
            SearchResult res;
            res.filename = doc.filename;
            res.score = similarity;
            res.snippet = highlighted_sentence;
            res.top_terms = top_terms;
            res.term_comparison = term_comparison;
            results.push_back(res);
        }
        
        sort(results.begin(), results.end(), [](const SearchResult &a, const SearchResult &b) {
            return a.score > b.score;
        });
        
        auto end_query = chrono::high_resolution_clock::now();
        chrono::duration<double, milli> query_time = end_query - start_query;
        auto end_total = chrono::high_resolution_clock::now();
        chrono::duration<double, milli> total_time = end_total - start_total;
        
        // Output search JSON
        cout << "{" << endl;
        cout << "  \"stats\": {" << endl;
        cout << "    \"indexing_time_ms\": " << indexing_time.count() << "," << endl;
        cout << "    \"query_time_ms\": " << query_time.count() << "," << endl;
        cout << "    \"total_time_ms\": " << total_time.count() << "," << endl;
        cout << "    \"vocabulary_size\": " << vocabulary.size() << "," << endl;
        cout << "    \"total_documents\": " << num_docs << endl;
        cout << "  }," << endl;
        
        cout << "  \"query_preprocessing\": {" << endl;
        cout << "    \"raw\": \"" << escape_json(query) << "\"," << endl;
        
        cout << "    \"tokens\": [";
        for (size_t i = 0; i < query_raw_tokens.size(); i++) {
            cout << "\"" << escape_json(query_raw_tokens[i]) << "\"" << (i + 1 < query_raw_tokens.size() ? ", " : "");
        }
        cout << "]," << endl;
        
        cout << "    \"stop_words_removed\": [";
        for (size_t i = 0; i < query_stop_words_removed.size(); i++) {
            cout << "\"" << escape_json(query_stop_words_removed[i]) << "\"" << (i + 1 < query_stop_words_removed.size() ? ", " : "");
        }
        cout << "]," << endl;
        
        cout << "    \"normalized\": [";
        for (size_t i = 0; i < query_normalized.size(); i++) {
            cout << "\"" << escape_json(query_normalized[i]) << "\"" << (i + 1 < query_normalized.size() ? ", " : "");
        }
        cout << "]" << endl;
        cout << "  }," << endl;
        
        cout << "  \"results\": [" << endl;
        for (size_t i = 0; i < results.size(); i++) {
            const auto &res = results[i];
            cout << "    {" << endl;
            cout << "      \"document\": \"" << escape_json(res.filename) << "\"," << endl;
            cout << "      \"score\": " << res.score << "," << endl;
            cout << "      \"snippet\": \"" << escape_json(res.snippet) << "\"," << endl;
            
            cout << "      \"top_terms\": [" << endl;
            for (size_t j = 0; j < res.top_terms.size(); j++) {
                const auto &term_pair = res.top_terms[j];
                double idf = log((1.0 + num_docs) / (1.0 + document_frequency[term_pair.first])) + 1.0;
                double tf = 0.0;
                for (const auto &d : documents) {
                    if (d.filename == res.filename) {
                        auto it = d.term_frequencies.find(term_pair.first);
                        if (it != d.term_frequencies.end()) {
                            tf = (double)it->second / d.total_words;
                        }
                        break;
                    }
                }
                cout << "        {\"term\": \"" << escape_json(term_pair.first) << "\", \"tf\": " << tf << ", \"idf\": " << idf << ", \"tfidf\": " << term_pair.second << "}" << (j + 1 < res.top_terms.size() ? "," : "") << endl;
            }
            cout << "      ]," << endl;
            
            cout << "      \"query_vector_comparison\": [" << endl;
            for (size_t j = 0; j < res.term_comparison.size(); j++) {
                const auto &comp = res.term_comparison[j];
                cout << "        {\"term\": \"" << escape_json(get<0>(comp)) << "\", \"query_tfidf\": " << get<1>(comp) << ", \"doc_tfidf\": " << get<2>(comp) << "}" << (j + 1 < res.term_comparison.size() ? "," : "") << endl;
            }
            cout << "      ]" << endl;
            cout << "    }" << (i + 1 < results.size() ? "," : "") << endl;
        }
        cout << "  ]" << endl;
        cout << "}" << endl;
    }
    
    return 0;
}
