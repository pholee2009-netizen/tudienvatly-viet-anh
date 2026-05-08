
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { PhysicsTerm } from './types';
import { generateImageForTerm, fetchTermDetails, generateSpeechForTerm } from './services/geminiService';
import { physicsTerms } from './data/physicsTermsList';

// Helper functions from Gemini docs for audio decoding
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}


const DetailsSpinner: React.FC = () => (
  <div className="flex flex-col items-center justify-center space-y-4 h-full">
    <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-cyan-500"></div>
    <p className="text-cyan-200 text-lg">Đang tải chi tiết thuật ngữ...</p>
  </div>
);

const ImageSpinner: React.FC = () => (
    <div className="flex flex-col items-center justify-center w-full h-full min-h-48 bg-gray-900/50 rounded-lg">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-400"></div>
      <p className="text-cyan-300 text-sm mt-3">AI đang vẽ hình minh họa...</p>
    </div>
  );

const App: React.FC = () => {
  const [selectedTerm, setSelectedTerm] = useState<PhysicsTerm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isImageLoading, setIsImageLoading] = useState<boolean>(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterTerm, setFilterTerm] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);


  const fetchAndDisplayTerm = useCallback(async (termName: string) => {
    if (!termName) return;
    if (selectedTerm?.vietnamese === termName && !error) return;

    setIsSearching(true);
    setError(null);
    setSelectedTerm(null);
    setGeneratedImage(null);
    setImageError(null);

    try {
      const termDetails = await fetchTermDetails(termName.trim());
      setSelectedTerm(termDetails);
    } catch (e: unknown) {
      if (e instanceof Error) {
        setError(e.message);
      } else {
        setError("Đã xảy ra lỗi không xác định khi tìm kiếm.");
      }
      setSelectedTerm(null);
    } finally {
      setIsSearching(false);
    }
  }, [selectedTerm, error]);


  const handleTermClick = (term: string) => {
    setSearchTerm(term);
    fetchAndDisplayTerm(term);
  };
  
  useEffect(() => {
    if (!selectedTerm) {
      return;
    }

    const generateImage = async () => {
      setIsImageLoading(true);
      setImageError(null);
      try {
        const imageUrl = await generateImageForTerm(selectedTerm.image_prompt);
        setGeneratedImage(imageUrl);
      } catch (e: any) {
        setImageError(e.message || 'Lỗi tạo ảnh.');
        setGeneratedImage(null);
      } finally {
        setIsImageLoading(false);
      }
    };

    generateImage();
  }, [selectedTerm]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    fetchAndDisplayTerm(searchTerm);
  };

  const handleSpeak = async (text: string) => {
    if (isSpeaking) return;
    
    setIsSpeaking(true);
    setAudioError(null);

    try {
        const base64Audio = await generateSpeechForTerm(text);

        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        const audioContext = audioContextRef.current;
        
        const audioBuffer = await decodeAudioData(
            decode(base64Audio),
            audioContext,
            24000,
            1,
        );

        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        source.start();
        source.onended = () => {
            setIsSpeaking(false);
        };

    } catch (e: any) {
        setAudioError(e.message || 'Lỗi tạo âm thanh.');
        setIsSpeaking(false);
    }
  };

  const filteredPhysicsTerms = physicsTerms.filter(term =>
    term.toLowerCase().includes(filterTerm.toLowerCase())
  );


  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center p-4 sm:p-6 md:p-8 font-sans">
      <div className="w-full max-w-7xl mx-auto">
        <header className="text-center mb-6">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600">
            TỪ ĐIỂN VẬT LÝ VIỆT-ANH
          </h1>
          <p className="text-gray-400 mt-2 text-lg">
            Khám phá các khái niệm vật lý với lời giải thích & hình ảnh từ AI
          </p>
          <a
            href="https://drive.google.com/drive/folders/1-xmGtZp7ki-Ak5rX3EuE3VTaErSaO57rtp6rgfXevIcd0IJRvt2cV0JaJTf4XOyQIdiQrhsW"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block px-8 py-3 bg-gradient-to-r from-teal-500 to-indigo-600 text-white font-bold rounded-lg shadow-md hover:shadow-indigo-500/40 transform hover:scale-105 transition-all duration-300 ease-in-out"
          >
            KHO VIDEO CHUYÊN ĐỀ
          </a>
        </header>

        <div className="mb-6">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 bg-gray-800/30 p-4 rounded-xl shadow-lg">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Nhập một thuật ngữ vật lý (ví dụ: Lực hấp dẫn)"
              className="flex-grow bg-gray-900/50 text-white placeholder-gray-500 px-4 py-3 rounded-lg border-2 border-transparent focus:border-cyan-500 focus:ring-0 focus:outline-none transition-colors"
              aria-label="Search for a physics term"
            />
            <button
              type="submit"
              disabled={isSearching || !searchTerm.trim()}
              className="px-8 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold rounded-lg shadow-md hover:shadow-cyan-500/40 transform hover:scale-105 transition-all duration-300 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
            >
              {isSearching ? (
                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white mx-auto"></div>
              ) : 'Tra cứu'}
            </button>
          </form>
        </div>

        <main className="bg-gray-800/50 backdrop-blur-sm rounded-2xl shadow-2xl shadow-cyan-500/10 p-6 min-h-[70vh]">
          <div className="flex flex-col md:flex-row gap-6 h-full">
            <div className="md:w-1/3 h-full flex flex-col">
              <h2 className="text-2xl font-bold mb-4 text-cyan-300 border-b-2 border-cyan-700 pb-2">Danh sách thuật ngữ</h2>
              <div className="mb-3">
                <input
                  type="text"
                  value={filterTerm}
                  onChange={(e) => setFilterTerm(e.target.value)}
                  placeholder="Lọc danh sách..."
                  className="w-full bg-gray-900/50 text-white placeholder-gray-500 px-3 py-2 rounded-lg border-2 border-transparent focus:border-cyan-600 focus:ring-0 focus:outline-none transition-colors"
                  aria-label="Filter physics terms list"
                />
              </div>
              <div className="overflow-y-auto max-h-[calc(65vh-52px)] pr-2 space-y-2">
                {filteredPhysicsTerms.map((term) => (
                  <button
                    key={term}
                    onClick={() => handleTermClick(term)}
                    className={`w-full text-left p-3 rounded-md transition-colors duration-200 text-sm ${
                        selectedTerm?.vietnamese === term
                        ? 'bg-cyan-600 text-white font-semibold'
                        : 'bg-gray-800/60 hover:bg-gray-700/80'
                    }`}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
            <div className="md:w-2/3 h-full flex flex-col">
              <h2 className="text-2xl font-bold mb-4 text-cyan-300 border-b-2 border-cyan-700 pb-2">Chi tiết & Giải thích</h2>
              <div className="flex-grow bg-gray-900/40 rounded-lg p-6 flex flex-col min-h-[65vh] max-h-[72vh] overflow-y-auto">
                {isSearching ? <DetailsSpinner /> 
                : error ? (
                    <div className="h-full flex flex-col items-center justify-center text-center">
                        <p className="text-red-400 text-xl">{error}</p>
                    </div>
                )
                : selectedTerm ? (
                  <div className="w-full h-full flex flex-col text-left transition-opacity duration-500">
                    <div>
                      <h3 className="text-2xl font-bold text-cyan-300">{selectedTerm.vietnamese}</h3>
                      <p className="text-xl text-gray-400 italic">{selectedTerm.english}</p>
                    </div>
                    <div className="text-gray-200 text-base leading-relaxed mt-4 space-y-4 flex-grow">
                        <div>
                           <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-cyan-400 mb-1">Giải thích (Tiếng Việt):</h4>
                            <button
                              onClick={() => handleSpeak(selectedTerm.explanation)}
                              disabled={isSpeaking}
                              className="p-1 rounded-full text-cyan-300 hover:bg-cyan-700/50 disabled:text-gray-500 disabled:cursor-wait transition-colors"
                              aria-label="Đọc giải thích"
                            >
                              {isSpeaking ? (
                                <svg className="w-5 h-5 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                              ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                              )}
                            </button>
                          </div>
                          <p>{selectedTerm.explanation}</p>
                          {audioError && <p className="text-red-400 text-xs mt-1 pl-1">{audioError}</p>}
                        </div>
                        <div>
                          <h4 className="font-semibold text-cyan-400 mb-1">Explanation (English):</h4>
                          <p>{selectedTerm.explanation_en}</p>
                        </div>
                    </div>
                      <hr className="w-full border-cyan-700 my-4" />
                      <div>
                        <h4 className="font-semibold text-cyan-400 mb-2">Hình ảnh minh họa bởi AI:</h4>
                        {isImageLoading ? <ImageSpinner /> : null}
                        {imageError && !isImageLoading ? <p className="text-red-400 text-center">{imageError}</p> : null}
                        {generatedImage && !isImageLoading ? (
                            <img src={generatedImage} alt={`Illustration for ${selectedTerm.english}`} className="rounded-lg w-full h-auto object-cover border-2 border-cyan-800 shadow-lg shadow-cyan-500/10"/>
                        ) : null}
                      </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center">
                      <p className="text-gray-500 text-xl text-center">Chọn một cụm từ từ danh sách bên trái hoặc sử dụng thanh tìm kiếm để xem chi tiết.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
