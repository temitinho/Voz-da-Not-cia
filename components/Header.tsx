
import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="py-8 px-4 text-center">
      <div className="inline-flex items-center justify-center p-3 mb-4 bg-blue-600 rounded-2xl shadow-lg shadow-blue-200">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      </div>
      <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">Voz da Notícia</h1>
      <p className="mt-3 text-lg text-slate-600 max-w-2xl mx-auto">
        Transforme fotos de notícias em áudio. Envie uma imagem de um jornal ou site brasileiro e ouça a narração inteligente.
      </p>
    </header>
  );
};

export default Header;
