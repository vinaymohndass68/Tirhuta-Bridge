
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { ScriptType, TransliterationState, AppMode, VisionState, UniversalState } from './types';
import { transliterateText, vattezhuthuVision, universalScriptVision } from './services/geminiService';
import { readFileAsText, downloadAsTxt, downloadAsDoc, downloadAsPdf } from './utils/fileHandlers';
import { 
  ArrowsRightLeftIcon, 
  ArrowDownTrayIcon, 
  DocumentPlusIcon, 
  TrashIcon, 
  DocumentTextIcon,
  SparklesIcon,
  LanguageIcon,
  InformationCircleIcon,
  ChatBubbleLeftRightIcon,
  PhotoIcon,
  ClipboardIcon,
  CheckIcon,
  PencilIcon,
  PlusIcon,
  MinusIcon,
  ClockIcon,
  CameraIcon,
  XMarkIcon,
  ArrowUpTrayIcon,
  GlobeAltIcon,
  BeakerIcon
} from '@heroicons/react/24/outline';

const LOADING_MESSAGES = [
  "Bridging scripts...",
  "Analyzing phonetics...",
  "Mapping characters...",
  "Preserving heritage...",
  "Finalizing transliteration..."
];

const VISION_LOADING_MESSAGES = [
  "Scanning ancient script...",
  "Identifying Vattezhuthu strokes...",
  "Mapping to modern Tamil...",
  "Generating English translation...",
  "Perfecting heritage insights..."
];

const UNIVERSAL_LOADING_MESSAGES = [
  "Deep scanning image...",
  "Analyzing glyph geometry...",
  "Consulting historical databases...",
  "Identifying script lineage...",
  "Finalizing digital transcription...",
  "Crafting English translation..."
];

const MIN_FONT_SIZE = 12;
const MAX_FONT_SIZE = 72;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const App: React.FC = () => {
  const [activeMode, setActiveMode] = useState<AppMode>(AppMode.TRANSLITERATE);
  
  // States
  const [transState, setTransState] = useState<TransliterationState>({
    inputText: '',
    outputText: '',
    sourceScript: ScriptType.DEVANAGARI,
    isLoading: false,
    progress: 0,
    error: null,
  });

  const [visionState, setVisionState] = useState<VisionState>({
    image: null,
    vattezhuthuText: '',
    tamilText: '',
    englishTranslation: '',
    isLoading: false,
    error: null
  });

  const [universalState, setUniversalState] = useState<UniversalState>({
    image: null,
    identifiedLanguage: '',
    transcription: '',
    translation: '',
    isLoading: false,
    error: null
  });

  const [loadingMsgIndex, setLoadingMsgIndex] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  const [isHandwritten, setIsHandwritten] = useState(false);
  const [inputFontSize, setInputFontSize] = useState(20);
  const [outputFontSize, setOutputFontSize] = useState(24);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const visionInputRef = useRef<HTMLInputElement>(null);
  const universalInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let interval: number;
    const isLoading = 
      activeMode === AppMode.TRANSLITERATE ? transState.isLoading : 
      activeMode === AppMode.VISION ? visionState.isLoading : 
      universalState.isLoading;

    if (isLoading) {
      interval = window.setInterval(() => {
        setLoadingMsgIndex(prev => (prev + 1) % 5);
      }, 2000);
    } else {
      setLoadingMsgIndex(0);
    }
    return () => clearInterval(interval);
  }, [transState.isLoading, visionState.isLoading, universalState.isLoading, activeMode]);

  const targetScript = transState.sourceScript === ScriptType.DEVANAGARI ? ScriptType.TIRHUTA : ScriptType.DEVANAGARI;

  const handleTransliterate = async () => {
    if (!transState.inputText.trim()) return;
    setTransState(prev => ({ ...prev, isLoading: true, progress: 0, error: null, outputText: '' }));
    try {
      const chunkSize = 5000; 
      const chunks: string[] = [];
      let currentPos = 0;
      const text = transState.inputText;
      while (currentPos < text.length) {
        let endPos = currentPos + chunkSize;
        if (endPos < text.length) {
          const lastNewline = text.lastIndexOf('\n', endPos);
          if (lastNewline > currentPos) endPos = lastNewline + 1;
        }
        chunks.push(text.substring(currentPos, endPos));
        currentPos = endPos;
      }
      let accumulatedResult = "";
      for (let i = 0; i < chunks.length; i++) {
        let success = false;
        let retries = 0;
        const maxRetries = 3;
        while (!success && retries < maxRetries) {
          try {
            if (i > 0 && retries === 0) await sleep(2000); 
            const result = await transliterateText(chunks[i], transState.sourceScript, targetScript);
            accumulatedResult += result;
            const currentProgress = Math.round(((i + 1) / chunks.length) * 100);
            setTransState(prev => ({ ...prev, outputText: accumulatedResult, progress: currentProgress }));
            success = true;
          } catch (err: any) {
            const isQuotaError = err.message?.includes('Quota') || err.message?.includes('429');
            if (isQuotaError && retries < maxRetries - 1) {
              retries++;
              const waitTime = 15;
              for (let s = waitTime; s > 0; s--) {
                setRetryCountdown(s);
                await sleep(1000);
              }
              setRetryCountdown(null);
            } else throw err;
          }
        }
      }
      setTransState(prev => ({ ...prev, isLoading: false }));
    } catch (err: any) {
      setTransState(prev => ({ ...prev, isLoading: false, error: err.message || 'Transliteration failed.' }));
    } finally {
      setRetryCountdown(null);
    }
  };

  const handleVisionUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setVisionState(prev => ({ ...prev, image: reader.result as string, vattezhuthuText: '', tamilText: '', englishTranslation: '', error: null }));
    };
    reader.readAsDataURL(file);
  };

  const handleVisionProcess = async () => {
    if (!visionState.image) return;
    setVisionState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const { vattezhuthu, tamil, english } = await vattezhuthuVision(visionState.image);
      setVisionState(prev => ({ ...prev, isLoading: false, vattezhuthuText: vattezhuthu, tamilText: tamil, englishTranslation: english }));
    } catch (err: any) {
      setVisionState(prev => ({ ...prev, isLoading: false, error: err.message }));
    }
  };

  const handleUniversalUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setUniversalState(prev => ({ 
        ...prev, 
        image: reader.result as string, 
        identifiedLanguage: '', 
        transcription: '', 
        translation: '', 
        error: null 
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleUniversalProcess = async () => {
    if (!universalState.image) return;
    setUniversalState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const { identifiedLanguage, transcription, translation } = await universalScriptVision(universalState.image);
      setUniversalState(prev => ({ 
        ...prev, 
        isLoading: false, 
        identifiedLanguage, 
        transcription, 
        translation 
      }));
    } catch (err: any) {
      setUniversalState(prev => ({ ...prev, isLoading: false, error: err.message }));
    }
  };

  const toggleScript = () => {
    setTransState(prev => ({
      ...prev,
      sourceScript: prev.sourceScript === ScriptType.DEVANAGARI ? ScriptType.TIRHUTA : ScriptType.DEVANAGARI,
      inputText: prev.outputText || prev.inputText,
      outputText: prev.outputText ? prev.inputText : '',
      progress: 0
    }));
  };

  const clearVision = () => {
    setVisionState({ image: null, vattezhuthuText: '', tamilText: '', englishTranslation: '', isLoading: false, error: null });
    if (visionInputRef.current) visionInputRef.current.value = '';
  };

  const clearUniversal = () => {
    setUniversalState({ image: null, identifiedLanguage: '', transcription: '', translation: '', isLoading: false, error: null });
    if (universalInputRef.current) universalInputRef.current.value = '';
  };

  const copyToClipboard = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) { console.error('Failed to copy', err); }
  };

  const adjustFontSize = (type: 'input' | 'output', delta: number) => {
    if (type === 'input') setInputFontSize(prev => Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, prev + delta)));
    else setOutputFontSize(prev => Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, prev + delta)));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-stone-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-10 h-10 bg-orange-600 rounded-lg flex items-center justify-center text-white shadow-lg">
              <LanguageIcon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-stone-900 leading-tight">Digital Heritage</h1>
              <p className="text-xs text-stone-500 font-medium uppercase tracking-wider">Ancient ⇋ Modern Scripts</p>
            </div>
          </div>
          <div className="flex items-center space-x-1 bg-stone-100 p-1 rounded-xl overflow-x-auto no-scrollbar">
            <button 
              onClick={() => setActiveMode(AppMode.TRANSLITERATE)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeMode === AppMode.TRANSLITERATE ? 'bg-white text-orange-600 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
            >
              Tirhuta Bridge
            </button>
            <button 
              onClick={() => setActiveMode(AppMode.VISION)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeMode === AppMode.VISION ? 'bg-white text-orange-600 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
            >
              Vattezhuthu Vision
            </button>
            <button 
              onClick={() => setActiveMode(AppMode.UNIVERSAL)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${activeMode === AppMode.UNIVERSAL ? 'bg-white text-orange-600 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
            >
              Universal Script
            </button>
          </div>
        </div>
      </header>

      <main className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {activeMode === AppMode.TRANSLITERATE && (
          /* Tirhuta Transliterate Tab */
          <>
            <div className="mb-8 p-4 bg-orange-50 border border-orange-100 rounded-xl flex items-start space-x-3 text-orange-900 shadow-sm">
              <InformationCircleIcon className="w-6 h-6 flex-shrink-0 text-orange-500 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold mb-1">Tirhuta Bridge Mode</p>
                <p className="opacity-90">Seamlessly transliterate between Devanagari and Tirhuta scripts for Maithili text documents.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
              <div className="flex flex-col space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="px-3 py-1 bg-stone-100 border border-stone-200 rounded-full text-xs font-bold text-stone-600 uppercase tracking-tighter">
                      From: {transState.sourceScript}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center space-x-1 px-3 py-1.5 text-sm font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-md transition-colors"
                    >
                      <DocumentPlusIcon className="w-4 h-4" />
                      <span>Upload</span>
                    </button>
                    <input type="file" ref={fileInputRef} onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if(file) {
                        const text = await readFileAsText(file);
                        setTransState(prev => ({ ...prev, inputText: text, outputText: '', progress: 0 }));
                      }
                    }} className="hidden" accept=".txt,.doc,.docx,.pdf" />
                    <button onClick={() => setTransState(prev => ({...prev, inputText: ''}))} className="p-1.5 text-stone-400 hover:text-red-500 rounded-md transition-all"><TrashIcon className="w-5 h-5" /></button>
                  </div>
                </div>
                <div className="relative flex-grow min-h-[400px]">
                  <textarea
                    value={transState.inputText}
                    onChange={(e) => setTransState(prev => ({ ...prev, inputText: e.target.value }))}
                    placeholder={`Type or paste Maithili text in ${transState.sourceScript.toLowerCase()}...`}
                    style={{ fontSize: `${inputFontSize}px` }}
                    className="w-full h-full p-6 border border-stone-200 rounded-xl shadow-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent resize-none script-font bg-white transition-all outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="px-3 py-1 bg-stone-100 border border-stone-200 rounded-full text-xs font-bold text-stone-600 uppercase tracking-tighter">
                      To: {targetScript}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1 bg-stone-100 p-1 rounded-lg border border-stone-200">
                    <button onClick={() => setIsHandwritten(!isHandwritten)} className={`p-1.5 rounded-md transition-all ${isHandwritten ? 'bg-blue-100 text-blue-600' : 'text-stone-500 hover:bg-white'}`}><PencilIcon className="w-5 h-5" /></button>
                    <button onClick={() => copyToClipboard(transState.outputText)} disabled={!transState.outputText} className={`p-1.5 rounded-md transition-all ${isCopied ? 'bg-emerald-100 text-emerald-600' : 'text-stone-500 hover:bg-white'}`}><ClipboardIcon className="w-5 h-5" /></button>
                    <div className="w-px h-6 bg-stone-300 mx-1"></div>
                    <button onClick={() => downloadAsPdf(transState.outputText, 'tirhuta_trans', isHandwritten)} disabled={!transState.outputText} className="p-1.5 text-stone-500 hover:text-orange-600"><ArrowDownTrayIcon className="w-5 h-5" /></button>
                  </div>
                </div>
                <div className="relative flex-grow min-h-[400px]">
                  <textarea
                    readOnly
                    value={transState.outputText}
                    placeholder="Transliterated result..."
                    style={{ fontSize: `${outputFontSize}px` }}
                    className={`w-full h-full p-6 border border-stone-200 rounded-xl shadow-sm outline-none resize-none transition-all ${isHandwritten ? 'handwritten-font bg-[#fffaf3] text-blue-700' : 'script-font bg-stone-50 text-stone-900'}`}
                  />
                  {transState.isLoading && (
                    <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center rounded-xl z-20">
                      <div className="flex flex-col items-center space-y-4">
                        {retryCountdown !== null ? (
                          <div className="text-center animate-pulse">
                            <ClockIcon className="w-12 h-12 text-orange-600 mx-auto mb-2" />
                            <p className="font-bold">Rate Limit Wait: {retryCountdown}s</p>
                          </div>
                        ) : (
                          <>
                            <div className="w-12 h-12 border-4 border-orange-600 border-t-transparent rounded-full animate-spin"></div>
                            <p className="font-bold text-orange-900">{LOADING_MESSAGES[loadingMsgIndex]}</p>
                            <span className="text-orange-600 font-bold">{transState.progress}%</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-8 flex justify-center space-x-4">
              <button onClick={toggleScript} className="flex items-center space-x-2 px-6 py-3 bg-white border border-stone-200 rounded-xl font-bold hover:bg-stone-50"><ArrowsRightLeftIcon className="w-5 h-5" /><span>Swap Scripts</span></button>
              <button onClick={handleTransliterate} disabled={transState.isLoading || !transState.inputText} className="px-12 py-3 bg-orange-600 text-white rounded-xl font-bold shadow-lg hover:bg-orange-700 disabled:bg-stone-300">Transliterate</button>
            </div>
          </>
        )}

        {activeMode === AppMode.VISION && (
          /* Vattezhuthu Vision Tab */
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="p-4 bg-teal-50 border border-teal-100 rounded-xl flex items-start space-x-3 text-teal-900 shadow-sm">
              <CameraIcon className="w-6 h-6 flex-shrink-0 text-teal-500 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold mb-1">Vattezhuthu Vision Mode</p>
                <p className="opacity-90">Upload an image of handwritten Vattezhuthu script. We'll extract the digital script, recognize modern Tamil, and provide an English translation.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              <div className="lg:col-span-1 space-y-4">
                <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">Source Image</h3>
                <div 
                  onClick={() => visionInputRef.current?.click()}
                  className={`aspect-[4/5] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden relative ${visionState.image ? 'border-teal-500 bg-white' : 'border-stone-300 hover:border-teal-400 bg-stone-50'}`}
                >
                  {visionState.image ? (
                    <>
                      <img src={visionState.image} className="w-full h-full object-contain" alt="Vattezhuthu Preview" />
                      <button onClick={(e) => { e.stopPropagation(); clearVision(); }} className="absolute top-2 right-2 p-1 bg-stone-900/50 text-white rounded-full hover:bg-stone-900"><XMarkIcon className="w-5 h-5" /></button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center text-stone-400 space-y-2">
                      <ArrowUpTrayIcon className="w-12 h-12 mb-2" />
                      <p className="font-bold">Click to upload image</p>
                    </div>
                  )}
                </div>
                <input type="file" ref={visionInputRef} onChange={handleVisionUpload} className="hidden" accept="image/*" />
                <button onClick={handleVisionProcess} disabled={visionState.isLoading || !visionState.image} className="w-full py-4 bg-teal-600 text-white rounded-xl font-bold shadow-lg hover:bg-teal-700 disabled:bg-stone-300 transition-all flex items-center justify-center space-x-2">
                  {visionState.isLoading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <><SparklesIcon className="w-5 h-5" /><span>Analyze Script</span></>}
                </button>
              </div>
              <div className="lg:col-span-2 space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  {/* Digital Vattezhuthu Script */}
                  <div className="flex flex-col space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">Digital Vattezhuthu Script</h3>
                      {visionState.vattezhuthuText && (
                        <button onClick={() => copyToClipboard(visionState.vattezhuthuText)} className="p-1 text-stone-400 hover:text-teal-600"><ClipboardIcon className="w-4 h-4" /></button>
                      )}
                    </div>
                    <div className="min-h-[120px] bg-white border border-stone-200 rounded-2xl p-6 shadow-sm relative group">
                      <p className={`text-3xl leading-relaxed text-stone-900 ${!visionState.vattezhuthuText && 'text-stone-300 italic text-base'}`}>
                        {visionState.vattezhuthuText || "Extracted Vattezhuthu script will appear here..."}
                      </p>
                      {visionState.isLoading && <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center rounded-2xl"><p className="text-teal-900 font-bold animate-pulse">{VISION_LOADING_MESSAGES[loadingMsgIndex]}</p></div>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col space-y-3">
                      <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">Recognized Tamil</h3>
                      <div className="min-h-[200px] bg-white border border-stone-200 rounded-2xl p-6 shadow-sm relative group">
                        <p className={`tamil-font text-2xl leading-relaxed ${!visionState.tamilText && 'text-stone-300 italic text-base'}`}>{visionState.tamilText || "Modern Tamil transcription..."}</p>
                      </div>
                    </div>
                    <div className="flex flex-col space-y-3">
                      <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">English Translation</h3>
                      <div className="min-h-[200px] bg-stone-50 border border-stone-200 rounded-2xl p-6 shadow-sm relative group">
                        <p className={`text-lg leading-relaxed text-stone-700 ${!visionState.englishTranslation && 'text-stone-300 italic text-base'}`}>{visionState.englishTranslation || "English translation..."}</p>
                      </div>
                    </div>
                  </div>
                </div>
                {(visionState.tamilText || visionState.englishTranslation || visionState.vattezhuthuText) && (
                  <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-stone-200">
                    <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Vattezhuthu: ${visionState.vattezhuthuText}\n\nTamil: ${visionState.tamilText}\n\nEnglish: ${visionState.englishTranslation}`)}`, '_blank')} className="flex items-center space-x-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 font-bold transition-colors"><ChatBubbleLeftRightIcon className="w-5 h-5" /><span>WhatsApp Share</span></button>
                    <button onClick={() => downloadAsTxt(`Vattezhuthu Script:\n${visionState.vattezhuthuText}\n\nTamil transcription:\n${visionState.tamilText}\n\nEnglish Translation:\n${visionState.englishTranslation}`, 'vattezhuthu_analysis')} className="flex items-center space-x-2 px-4 py-2 bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 font-bold transition-colors"><DocumentTextIcon className="w-5 h-5" /><span>Export TXT</span></button>
                    <button onClick={() => downloadAsPdf(`${visionState.vattezhuthuText}\n\n${visionState.tamilText}\n\n--- English Translation ---\n\n${visionState.englishTranslation}`, 'vattezhuthu_discovery', false)} className="flex items-center space-x-2 px-4 py-2 bg-orange-50 text-orange-700 rounded-lg hover:bg-orange-100 font-bold transition-colors"><ArrowDownTrayIcon className="w-5 h-5" /><span>Download PDF</span></button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeMode === AppMode.UNIVERSAL && (
          /* Universal Script Tab */
          <div className="space-y-8 animate-in fade-in duration-500">
            <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-xl flex items-start space-x-3 text-indigo-900 shadow-sm">
              <GlobeAltIcon className="w-6 h-6 flex-shrink-0 text-indigo-500 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold mb-1">Universal Script Recognition</p>
                <p className="opacity-90">Upload an image of ANY script (ancient or modern). We will identify the script/language, provide digital text, and translate it to English.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* Left column: Image upload */}
              <div className="lg:col-span-1 space-y-4">
                <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">Input Image</h3>
                <div 
                  onClick={() => universalInputRef.current?.click()}
                  className={`aspect-[4/5] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden relative ${universalState.image ? 'border-indigo-500 bg-white' : 'border-stone-300 hover:border-indigo-400 bg-stone-50'}`}
                >
                  {universalState.image ? (
                    <>
                      <img src={universalState.image} className="w-full h-full object-contain" alt="Universal Preview" />
                      <button onClick={(e) => { e.stopPropagation(); clearUniversal(); }} className="absolute top-2 right-2 p-1 bg-stone-900/50 text-white rounded-full hover:bg-stone-900"><XMarkIcon className="w-5 h-5" /></button>
                    </>
                  ) : (
                    <div className="flex flex-col items-center text-stone-400 space-y-2">
                      <ArrowUpTrayIcon className="w-12 h-12 mb-2" />
                      <p className="font-bold">Drop ANY script here</p>
                      <p className="text-xs">Ancient, Modern, Handwriting</p>
                    </div>
                  )}
                </div>
                <input type="file" ref={universalInputRef} onChange={handleUniversalUpload} className="hidden" accept="image/*" />
                <button 
                  onClick={handleUniversalProcess} 
                  disabled={universalState.isLoading || !universalState.image} 
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold shadow-lg hover:bg-indigo-700 disabled:bg-stone-300 transition-all flex items-center justify-center space-x-2"
                >
                  {universalState.isLoading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <><BeakerIcon className="w-5 h-5" /><span>Discover Script</span></>
                  )}
                </button>
              </div>

              {/* Right column: Results */}
              <div className="lg:col-span-2 space-y-6">
                {/* Result Cards */}
                <div className="space-y-6">
                  {/* Identified Info Card */}
                  { (universalState.identifiedLanguage || universalState.isLoading) && (
                    <div className="p-5 bg-white border border-stone-200 rounded-2xl shadow-sm animate-in slide-in-from-top-4 duration-500">
                      <div className="flex items-center space-x-3 text-indigo-700 mb-3">
                        <GlobeAltIcon className="w-6 h-6" />
                        <h3 className="font-bold text-lg uppercase tracking-tight">Heritage Identification</h3>
                      </div>
                      <div className="relative">
                        {universalState.isLoading ? (
                          <div className="h-8 bg-stone-100 animate-pulse rounded w-1/2"></div>
                        ) : (
                          <p className="text-xl font-black text-stone-900">
                            {universalState.identifiedLanguage || "Awaiting identification..."}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Transcription */}
                    <div className="flex flex-col space-y-3">
                      <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">Digital Transcription</h3>
                      <div className="min-h-[250px] bg-white border border-stone-200 rounded-2xl p-6 shadow-sm relative">
                        {universalState.isLoading ? (
                          <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center rounded-2xl">
                            <p className="text-indigo-900 font-bold animate-pulse">{UNIVERSAL_LOADING_MESSAGES[loadingMsgIndex]}</p>
                          </div>
                        ) : (
                          <p className="text-2xl leading-relaxed text-stone-900 script-font whitespace-pre-wrap">
                            {universalState.transcription || "Digital text of the recognized language will appear here..."}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Translation */}
                    <div className="flex flex-col space-y-3">
                      <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest px-1">English Translation</h3>
                      <div className="min-h-[250px] bg-indigo-50/30 border border-stone-200 rounded-2xl p-6 shadow-sm relative">
                         {universalState.isLoading ? (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                          ) : (
                            <p className="text-lg leading-relaxed text-stone-700 whitespace-pre-wrap">
                              {universalState.translation || "English translation will appear here..."}
                            </p>
                          )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                {(universalState.transcription || universalState.translation) && (
                   <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-stone-200">
                    <button 
                      onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Language: ${universalState.identifiedLanguage}\n\nTranscription: ${universalState.transcription}\n\nTranslation: ${universalState.translation}`)}`, '_blank')} 
                      className="flex items-center space-x-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 font-bold transition-colors shadow-sm"
                    >
                      <ChatBubbleLeftRightIcon className="w-5 h-5" />
                      <span>Share result</span>
                    </button>
                    <button 
                      onClick={() => downloadAsTxt(`LANGUAGE: ${universalState.identifiedLanguage}\n\nTRANSCRIPTION:\n${universalState.transcription}\n\nTRANSLATION:\n${universalState.translation}`, 'heritage_discovery')} 
                      className="flex items-center space-x-2 px-4 py-2 bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 font-bold transition-colors shadow-sm"
                    >
                      <DocumentTextIcon className="w-5 h-5" />
                      <span>Export TXT</span>
                    </button>
                    <button 
                      onClick={() => downloadAsPdf(`${universalState.identifiedLanguage}\n\n${universalState.transcription}\n\n--- English Translation ---\n\n${universalState.translation}`, 'discovery_report', false)} 
                      className="flex items-center space-x-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 font-bold transition-colors shadow-sm"
                    >
                      <ArrowDownTrayIcon className="w-5 h-5" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Global Error Banner */}
        {(transState.error || visionState.error || universalState.error) && (
          <div className="mt-8 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center space-x-3 shadow-sm animate-bounce">
            <XMarkIcon className="w-6 h-6 flex-shrink-0" />
            <p className="font-bold">{transState.error || visionState.error || universalState.error}</p>
          </div>
        )}
      </main>

      <footer className="bg-stone-100 border-t border-stone-200 py-12 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center md:text-left">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest">About Discovery</h3>
              <p className="text-stone-600 text-sm leading-relaxed">
                From Tirhuta to Vattezhuthu and beyond, we bridge the gap between historical handwriting and modern digital typography.
              </p>
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest">Heritage Engine</h3>
              <ul className="text-stone-600 text-sm space-y-2">
                <li>• Maithili Transliteration</li>
                <li>• Ancient Vattezhuthu Vision</li>
                <li>• Universal Script AI Recognition</li>
                <li>• Global English Translation Bridge</li>
              </ul>
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-stone-500 uppercase tracking-widest">Technology</h3>
              <p className="text-stone-600 text-sm leading-relaxed">
                Powered by Gemini 3 Flash multimodal vision for sub-second recognition of obscure characters and ancient handwriting.
              </p>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-stone-200 text-center text-stone-400 text-xs">
            <p>&copy; 2024 Digital Heritage Bridge. Preserving global scripts for a digital future.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
