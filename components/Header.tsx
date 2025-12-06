import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="bg-gradient-to-b from-gray-900 via-gray-800 to-gray-800 border-b-4 border-black shadow-2xl relative z-50">
      <div className="container mx-auto px-4 py-6 flex items-center justify-between">
        <div className="flex items-center space-x-4 animate-slide-in opacity-0">
          <div className="bg-black p-0.5 rounded-full shadow-lg overflow-hidden w-16 h-16 flex-shrink-0 border-2 border-gray-600 flex items-center justify-center">
             <span className="text-5xl filter grayscale brightness-125 contrast-125 select-none" role="img" aria-label="Devil Icon">
              👿
             </span>
          </div>
          <div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-white drop-shadow-md font-['Noto_Sans_JP']">
              ぶしょーりゅうの英単語
            </h1>
            <p className="text-sm lg:text-base text-gray-400 font-medium tracking-wide mt-1">Bushoryu’s perfect satisfying cool face</p>
          </div>
        </div>
      </div>
    </header>
  );
};