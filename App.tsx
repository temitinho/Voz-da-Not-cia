
import React, { useState, useRef } from 'react';
import Header from './components/Header';
import { extractTextFromImage, generateSpeech } from './services/gemini';
import { decode, decodeAudioData, pcmToMp3 } from './utils/audio';

const App: React.FC = () => {
  const [image, setImage] = useState<string | null>(null);
  const [imageType, setImageType] = useState<string>('image/png');
  const [extractedText, setExtractedText] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [status, setStatus] = useState<string>('');
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [currentAudioBlob, setCurrentAudioBlob] = useState<Blob | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageType(file.type || 'image/png');
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
        setExtractedText('');
        setAudioPlaying(false);
        setCurrentAudioBlob(null);
        stopAudio();
      };
      reader.readAsDataURL(file);
    }
  };

  const stopAudio = () => {
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) {
        // Ignorar se já estiver parado
      }
      sourceNodeRef.current = null;
    }
    setAudioPlaying(false);
  };

  const processImageAndRead = async () => {
    if (!image) return;

    setIsProcessing(true);
    setStatus('Extraindo texto da imagem...');
    setCurrentAudioBlob(null);
    setExtractedText('');
    
    try {
      // 1. Extração de Texto via Gemini com MimeType correto
      const text = await extractTextFromImage(image, imageType);
      if (!text || text === "Não foi possível extrair o texto.") {
        throw new Error("O modelo não conseguiu identificar texto na imagem.");
      }
      setExtractedText(text);
      
      // 2. Geração de Fala (TTS) via Gemini
      setStatus('Gerando narração profissional...');
      const base64Audio = await generateSpeech(text);
      const audioBytes = decode(base64Audio);
      
      // 3. Conversão para MP3
      const mp3Blob = pcmToMp3(audioBytes, 24000);
      setCurrentAudioBlob(mp3Blob);
      
      // 4. Reprodução Local
      setStatus('Pronto! Reproduzindo...');
      playPcmAudio(audioBytes);
      
    } catch (error: any) {
      console.error("Erro no processamento:", error);
      let msg = 'Erro ao processar. Tente novamente.';
      if (error.message?.includes('503') || error.message?.includes('500')) {
        msg = 'O serviço está instável no momento. Por favor, aguarde alguns segundos e tente novamente.';
      } else if (error.message) {
        msg = error.message;
      }
      setStatus(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const playPcmAudio = async (audioBytes: Uint8Array) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const audioBuffer = await decodeAudioData(audioBytes, ctx, 24000, 1);
      
      stopAudio();

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      
      source.onended = () => {
        setAudioPlaying(false);
        setStatus('');
      };

      source.start();
      sourceNodeRef.current = source;
      setAudioPlaying(true);
    } catch (err) {
      console.error("Erro na reprodução:", err);
      setStatus('Erro ao reproduzir áudio.');
    }
  };

  const downloadAudio = () => {
    if (!currentAudioBlob) return;
    const url = URL.createObjectURL(currentAudioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noticia_voz_${new Date().getTime()}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <Header />
      
      <main className="max-w-4xl mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Coluna Esquerda */}
          <div className="space-y-6">
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 p-2">
              <div className="aspect-[4/5] bg-slate-100 rounded-2xl flex flex-col items-center justify-center relative group overflow-hidden">
                {image ? (
                  <>
                    <img src={image} alt="Preview" className="w-full h-full object-cover" />
                    <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity">
                      <span className="text-white font-medium bg-white/20 backdrop-blur-md px-4 py-2 rounded-full border border-white/30">Trocar Imagem</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                    </label>
                  </>
                ) : (
                  <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-slate-200 transition-colors">
                    <div className="p-4 bg-white rounded-full shadow-sm mb-4">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <span className="text-slate-600 font-medium">Clique para enviar imagem</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                )}
              </div>
            </div>

            <button
              onClick={processImageAndRead}
              disabled={!image || isProcessing}
              className={`w-full py-4 rounded-2xl font-bold text-lg shadow-lg transition-all transform active:scale-[0.98] ${
                !image || isProcessing 
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                : 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-blue-200'
              }`}
            >
              {isProcessing ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processando...
                </span>
              ) : 'Ler Notícia agora'}
            </button>
            
            {status && (
              <p className="text-center text-sm font-medium text-blue-600 bg-blue-50 py-2 px-4 rounded-full inline-block w-full">{status}</p>
            )}
          </div>

          {/* Coluna Direita */}
          <div className="flex flex-col h-full">
            <div className="flex-1 bg-white rounded-3xl shadow-xl border border-slate-100 p-6 flex flex-col min-h-[400px]">
              <div className="flex items-center justify-between mb-4 border-b border-slate-50 pb-4">
                <h2 className="text-xl font-bold text-slate-800">Texto Extraído</h2>
                <div className="flex items-center gap-2">
                  {currentAudioBlob && (
                    <button 
                      onClick={downloadAudio} 
                      title="Baixar MP3"
                      className="text-blue-600 hover:text-blue-700 p-2 rounded-full hover:bg-blue-50 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                    </button>
                  )}
                  {audioPlaying && (
                    <button 
                      onClick={stopAudio} 
                      title="Parar áudio"
                      className="text-red-500 hover:text-red-600 p-2 rounded-full hover:bg-red-50 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10h6v4H9z" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto max-h-[500px] pr-2 custom-scrollbar">
                {extractedText ? (
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {extractedText}
                  </p>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-60">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-sm">O texto aparecerá aqui após o envio</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
      
      {/* Background decoration */}
      <div className="fixed -bottom-20 -right-20 w-96 h-96 bg-blue-100 rounded-full blur-[100px] opacity-40 -z-10"></div>
      <div className="fixed -top-20 -left-20 w-80 h-80 bg-slate-200 rounded-full blur-[80px] opacity-30 -z-10"></div>
    </div>
  );
};

export default App;
