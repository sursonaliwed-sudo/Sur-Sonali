import React from 'react';
import { Mic, MicOff, Phone, PhoneOff, Calendar, Info, Loader2 } from 'lucide-react';
import { useGeminiLive, ConnectionStatus } from './hooks/useGeminiLive';
import Visualizer from './components/Visualizer';

const App: React.FC = () => {
  const { status, connect, disconnect, error, analyserNode } = useGeminiLive();
  const isConnected = status === ConnectionStatus.CONNECTED;
  const isConnecting = status === ConnectionStatus.CONNECTING;

  return (
    <div className="min-h-screen bg-gradient-to-br from-wedding-rose/20 via-white to-wedding-cream flex flex-col items-center relative overflow-hidden font-sans">
      
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-0 w-64 h-64 bg-wedding-gold/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-wedding-rose/20 rounded-full blur-3xl translate-x-1/3 translate-y-1/3"></div>

      {/* Header */}
      <header className="w-full max-w-4xl mx-auto p-6 flex flex-col items-center z-10">
        <h1 className="text-4xl md:text-5xl font-serif text-wedding-dark font-bold text-center mb-2 tracking-wide">
          Sur Sonali
        </h1>
        <p className="text-sm md:text-base text-wedding-dark/70 uppercase tracking-widest mb-8 border-b border-wedding-gold pb-2 px-8">
          Wedding Planner • Kolkata
        </p>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl px-6 z-10">
        
        {/* Assistant Card */}
        <div className="bg-white/80 backdrop-blur-xl shadow-2xl rounded-3xl p-8 w-full border border-white/50 flex flex-col items-center transition-all duration-500">
          
          {/* Avatar / Status Indicator */}
          <div className={`relative mb-8 transition-transform duration-700 ${isConnected ? 'scale-110' : 'scale-100'}`}>
            <div className={`w-32 h-32 rounded-full flex items-center justify-center border-4 ${isConnected ? 'border-green-400 shadow-[0_0_30px_rgba(74,222,128,0.4)]' : 'border-gray-200 shadow-lg'}`}>
              <div className="w-full h-full rounded-full overflow-hidden bg-gray-100 relative">
                 <img 
                   src="https://picsum.photos/300/300" 
                   alt="Vaani Assistant" 
                   className="w-full h-full object-cover opacity-90"
                 />
                 {/* Overlay for status */}
                 {!isConnected && !isConnecting && (
                    <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
                        <MicOff className="text-gray-500 w-10 h-10" />
                    </div>
                 )}
              </div>
            </div>
            
            {/* Status Badge */}
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                <span className={`px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm transition-colors duration-300 ${
                    isConnected ? 'bg-green-100 text-green-800' : 
                    isConnecting ? 'bg-blue-100 text-blue-800' : 
                    'bg-gray-200 text-gray-600'
                }`}>
                    {status === ConnectionStatus.CONNECTED ? 'Vaani is Live' : 
                     status === ConnectionStatus.CONNECTING ? 'Connecting...' : 'Offline'}
                </span>
            </div>
          </div>

          {/* Visualizer */}
          <div className="w-full mb-8 min-h-[120px] flex items-center justify-center">
             <Visualizer analyser={analyserNode} isConnected={isConnected} />
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg text-center w-full">
              {error}
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-col items-center gap-6 w-full">
            
            {!isConnected && !isConnecting ? (
                 <button
                 onClick={connect}
                 className="group relative flex items-center justify-center gap-3 px-8 py-4 bg-wedding-dark text-white rounded-full hover:bg-gray-800 transition-all shadow-lg hover:shadow-xl w-full max-w-sm"
               >
                 <Phone className="w-5 h-5 group-hover:animate-pulse" />
                 <span className="text-lg font-medium">Talk to Vaani</span>
               </button>
            ) : (
                <button
                onClick={disconnect}
                className="group flex items-center justify-center gap-3 px-8 py-4 bg-red-50 text-red-600 border border-red-200 rounded-full hover:bg-red-100 transition-all w-full max-w-sm"
                disabled={isConnecting}
              >
                {isConnecting ? <Loader2 className="w-5 h-5 animate-spin" /> : <PhoneOff className="w-5 h-5" />}
                <span className="text-lg font-medium">{isConnecting ? 'Connecting...' : 'End Conversation'}</span>
              </button>
            )}

            <p className="text-sm text-gray-500 text-center max-w-md">
                {isConnected 
                  ? "Vaani is listening. Ask about banquet halls, catering, or wedding packages." 
                  : "Tap the button above to start a voice call with our AI wedding planning assistant."}
            </p>
          </div>
        </div>

        {/* Quick Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mt-8">
            <div className="bg-white/60 p-4 rounded-2xl border border-white flex items-start gap-3 shadow-sm hover:shadow-md transition-shadow">
                <div className="bg-wedding-gold/20 p-2 rounded-lg text-wedding-dark">
                    <Calendar className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-serif font-bold text-wedding-dark">Appointments</h3>
                    <p className="text-xs text-gray-600 mt-1">Vaani can schedule a meeting with Mr. Sheshadri Bose.</p>
                </div>
            </div>
            <div className="bg-white/60 p-4 rounded-2xl border border-white flex items-start gap-3 shadow-sm hover:shadow-md transition-shadow">
                <div className="bg-wedding-rose/40 p-2 rounded-lg text-wedding-dark">
                    <Info className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-serif font-bold text-wedding-dark">Pricing</h3>
                    <p className="text-xs text-gray-600 mt-1">Provide guest count & date to get accurate estimates.</p>
                </div>
            </div>
        </div>

      </main>

      {/* Footer */}
      <footer className="w-full p-6 text-center z-10 mt-8">
        <p className="text-xs text-gray-400">
            Powered by Gemini 2.5 Live API & Google GenAI
        </p>
      </footer>
    </div>
  );
};

export default App;