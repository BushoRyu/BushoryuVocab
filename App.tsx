import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { InputForm } from './components/InputForm';
import { ResultPreview } from './components/ResultPreview';
import { generateCsvContent, fixCsvContent, regenerateSelectedRows } from './services/geminiService';
import { ArrowDownTrayIcon, SparklesIcon, ExclamationTriangleIcon, TrashIcon, WrenchScrewdriverIcon, CursorArrowRaysIcon, CheckCircleIcon, XMarkIcon } from '@heroicons/react/24/outline';

const App: React.FC = () => {
  // Initialize state from localStorage if available
  const [inputText, setInputText] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('teppeki_inputText') || '';
    }
    return '';
  });
  
  const [csvContent, setCsvContent] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('teppeki_csvContent');
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 100
  const progressInterval = useRef<any>(null);

  const [isFixing, setIsFixing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Manual Selection Mode States
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  useEffect(() => {
    // Safely check for Notification support
    if (typeof Notification !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(err => console.error("Notification permission error:", err));
    }
  }, []);

  // Persist inputText
  useEffect(() => {
    localStorage.setItem('teppeki_inputText', inputText);
  }, [inputText]);

  // Persist csvContent
  useEffect(() => {
    if (csvContent) {
      localStorage.setItem('teppeki_csvContent', csvContent);
    } else {
      localStorage.removeItem('teppeki_csvContent');
    }
  }, [csvContent]);

  const sendNotification = (title: string, body: string) => {
    if (
      typeof Notification !== 'undefined' && 
      Notification.permission === 'granted' && 
      document.visibilityState === 'hidden'
    ) {
      try {
        new Notification(title, {
          body: body,
          icon: '/icon.png' // Using icon.png reference though displayed as emoji in header
        });
      } catch (e) {
        console.error("Notification failed:", e);
      }
    }
  };

  // Organic/Random progress simulation
  const simulateProgress = () => {
    setProgress(0);
    if (progressInterval.current) clearInterval(progressInterval.current);

    const update = () => {
      setProgress((prev) => {
        // Stop automatically at 95% to wait for actual completion
        if (prev >= 95) return prev;
        
        // Random increment between 1 and 15
        const increment = Math.random() * 14 + 1;
        return Math.min(prev + increment, 95);
      });

      // Schedule next update randomly between 200ms and 800ms
      const nextDelay = Math.random() * 600 + 200;
      progressInterval.current = setTimeout(update, nextDelay);
    };

    update();
  };

  const stopProgress = () => {
    if (progressInterval.current) clearTimeout(progressInterval.current);
    setProgress(100);
    // Reset after animation
    setTimeout(() => {
      if (!isLoading) setProgress(0);
    }, 1500);
  };

  const handleGenerate = async () => {
    if (!inputText.trim()) return;

    setIsLoading(true);
    setError(null);
    setCsvContent(null);
    setSelectionMode(false);
    setSelectedIndices(new Set());
    simulateProgress();

    try {
      const result = await generateCsvContent(inputText);
      setCsvContent(result);
      sendNotification('生成完了', '鉄壁CSVの生成が完了しました。クリックして確認してください。');
    } catch (err: any) {
      setError(err.message || "CSV生成中にエラーが発生しました。");
      console.error(err);
      sendNotification('生成エラー', '鉄壁CSVの生成に失敗しました。');
    } finally {
      setIsLoading(false);
      stopProgress();
    }
  };

  const handleFix = async () => {
    if (!csvContent) return;

    setIsFixing(true);
    setError(null);
    setSelectionMode(false);
    
    // Also use progress bar for fixing
    setIsLoading(true); 
    simulateProgress();

    try {
      const fixedResult = await fixCsvContent(csvContent);
      setCsvContent(fixedResult);
      sendNotification('修正完了', 'CSVのバグ修正と補完が完了しました。');
    } catch (err: any) {
      setError(err.message || "修正中にエラーが発生しました。");
      console.error(err);
    } finally {
      setIsFixing(false);
      setIsLoading(false);
      stopProgress();
    }
  };

  const toggleSelectionMode = () => {
    setSelectionMode(!selectionMode);
    setSelectedIndices(new Set());
    setError(null);
  };

  const handleToggleRow = (index: number) => {
    const newSelected = new Set(selectedIndices);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedIndices(newSelected);
  };

  const handleRegenerateSelected = async () => {
    if (!csvContent || selectedIndices.size === 0) return;

    setIsFixing(true);
    setIsLoading(true); // For progress bar
    simulateProgress();
    setError(null);

    try {
      const result = await regenerateSelectedRows(csvContent, Array.from(selectedIndices));
      setCsvContent(result);
      setSelectionMode(false);
      setSelectedIndices(new Set());
      sendNotification('再生成完了', '選択した行の修正が完了しました。');
    } catch (err: any) {
      setError(err.message || "選択行の修正中にエラーが発生しました。");
      console.error(err);
    } finally {
      setIsFixing(false);
      setIsLoading(false);
      stopProgress();
    }
  };

  const handleDownload = () => {
    if (!csvContent) return;

    // Remove any potential Markdown code blocks if the AI added them despite instructions
    const cleanCsv = csvContent.replace(/^```csv\n/, '').replace(/\n```$/, '');

    const blob = new Blob([cleanCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    // Generate filename: BushoWord-YYYYMMDD.csv
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const fileName = `BushoWord-${year}${month}${day}.csv`;

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleClear = () => {
    if (!inputText && !csvContent) return;
    
    if (window.confirm('入力内容と生成結果をすべて消去しますか？')) {
      setInputText('');
      setCsvContent(null);
      localStorage.removeItem('teppeki_inputText');
      localStorage.removeItem('teppeki_csvContent');
      setSelectionMode(false);
      setSelectedIndices(new Set());
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans text-gray-100 bg-gray-900">
      <Header />

      <main className="flex-grow container mx-auto px-4 py-8 max-w-5xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Input */}
          <section className="flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-200 flex items-center">
                <span className="bg-indigo-600 text-white text-xs font-bold px-2 py-1 rounded mr-2">Step 1</span>
                単語リスト入力
              </h2>
              <button
                onClick={handleClear}
                className="text-gray-500 hover:text-red-400 transition-colors p-1"
                title="入力をクリア"
              >
                <TrashIcon className="h-5 w-5" />
              </button>
            </div>
            
            <InputForm 
              value={inputText} 
              onChange={setInputText} 
              disabled={isLoading || isFixing}
            />

            <div className="relative">
              <button
                onClick={handleGenerate}
                disabled={isLoading || isFixing || !inputText.trim() || selectionMode}
                className={`
                  group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white 
                  transition-all duration-200 shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 z-10 overflow-hidden
                  ${(isLoading || isFixing) 
                    ? 'bg-gray-800 cursor-not-allowed' 
                    : (!inputText.trim() || selectionMode)
                      ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-lg hover:-translate-y-0.5'
                  }
                `}
              >
                {/* Progress Bar Background */}
                {(isLoading || progress > 0) && (
                  <div 
                    className="absolute top-0 left-0 h-full bg-indigo-600 transition-all duration-300 ease-linear"
                    style={{ width: `${progress}%` }}
                  />
                )}
                
                {/* Content Overlay */}
                <span className="relative z-10 flex items-center">
                  <SparklesIcon className={`h-5 w-5 mr-2 ${isLoading ? 'animate-spin' : 'group-hover:text-indigo-200'}`} aria-hidden="true" />
                  {isLoading ? `生成中... ${Math.round(progress)}%` : 'CSVを生成する'}
                </span>
              </button>
            </div>

            {error && (
              <div className="bg-red-900/30 border-l-4 border-red-500 p-4 rounded-md animate-fade-in">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <ExclamationTriangleIcon className="h-5 w-5 text-red-400" aria-hidden="true" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-300">{error}</p>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Preview & Action */}
          <section className="flex flex-col space-y-4">
             <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-200 flex items-center">
                <span className="bg-emerald-600 text-white text-xs font-bold px-2 py-1 rounded mr-2">Step 2</span>
                プレビュー & 保存
              </h2>
            </div>

            {csvContent ? (
              <>
                <ResultPreview 
                  csvContent={csvContent} 
                  selectionMode={selectionMode}
                  selectedIndices={selectedIndices}
                  onToggleRow={handleToggleRow}
                />
                
                {/* Fix & Download Actions */}
                <div className="space-y-3">
                  
                  {/* Mode Switching and Actions */}
                  {!selectionMode ? (
                    <div className="flex space-x-2">
                      <button
                        onClick={handleFix}
                        disabled={isFixing || isLoading}
                        className={`
                          flex-1 flex justify-center items-center py-2 px-3 border text-sm font-medium rounded-lg 
                          transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500
                          ${isFixing 
                            ? 'bg-orange-900/20 border-orange-800 text-orange-400 cursor-not-allowed' 
                            : 'bg-gray-800 border-orange-900/50 text-orange-400 hover:bg-gray-700'
                          }
                        `}
                        title="全体をチェックして空欄を自動補完します"
                      >
                        <WrenchScrewdriverIcon className={`h-4 w-4 mr-2 ${isFixing ? 'animate-spin' : ''}`} />
                        {isFixing ? '修正中...' : 'バグを検知・修正（自動）'}
                      </button>

                      <button
                        onClick={toggleSelectionMode}
                        disabled={isFixing || isLoading}
                        className="flex-1 flex justify-center items-center py-2 px-3 border border-gray-600 text-sm font-medium rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 transition-colors"
                        title="特定の行だけを選んで作り直します"
                      >
                        <CursorArrowRaysIcon className="h-4 w-4 mr-2" />
                        手動で選択して再生成
                      </button>
                    </div>
                  ) : (
                    <div className="bg-indigo-900/20 p-3 rounded-lg border border-indigo-800 space-y-3">
                      <div className="flex justify-between items-center text-sm">
                        <span className="font-bold text-indigo-300">
                          {selectedIndices.size}個 選択中
                        </span>
                        <button onClick={toggleSelectionMode} className="text-gray-400 hover:text-gray-200">
                          <XMarkIcon className="h-5 w-5" />
                        </button>
                      </div>
                      <p className="text-xs text-indigo-400">
                        不備がある行をクリックしてチェックを入れてください。
                      </p>
                      <button
                        onClick={handleRegenerateSelected}
                        disabled={isFixing || selectedIndices.size === 0}
                        className={`
                          w-full flex justify-center items-center py-2 px-3 text-sm font-medium rounded-lg text-white
                          transition-colors shadow-sm
                          ${isFixing || selectedIndices.size === 0
                            ? 'bg-indigo-800 cursor-not-allowed' 
                            : 'bg-indigo-600 hover:bg-indigo-500'
                          }
                        `}
                      >
                         <CheckCircleIcon className={`h-4 w-4 mr-2 ${isFixing ? 'animate-spin' : ''}`} />
                        {isFixing ? '再生成中...' : '選択した行を修正実行'}
                      </button>
                    </div>
                  )}

                  <div className="p-4 bg-gray-800 rounded-lg border border-gray-700 shadow-sm mt-2">
                    <h3 className="text-sm font-semibold text-gray-300 mb-2">生成完了</h3>
                    <p className="text-xs text-gray-400 mb-4">
                      ファイル名: <code className="bg-gray-900 px-1 py-0.5 rounded text-gray-300">BushoWord-{new Date().getFullYear()}{String(new Date().getMonth() + 1).padStart(2, '0')}{String(new Date().getDate()).padStart(2, '0')}.csv</code><br/>
                      内容はExcelやGoogleスプレッドシートで開けます。
                    </p>
                    <button
                      onClick={handleDownload}
                      disabled={isFixing || isLoading || selectionMode}
                      className="w-full flex justify-center items-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-indigo-200 bg-indigo-900/50 hover:bg-indigo-900 hover:text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors disabled:opacity-50"
                    >
                      <ArrowDownTrayIcon className="h-5 w-5 mr-2" />
                      CSVをダウンロード
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-grow flex flex-col items-center justify-center p-8 bg-gray-800 border-2 border-dashed border-gray-700 rounded-lg text-center h-80">
                <div className="p-3 bg-gray-700 rounded-full mb-3">
                  <ArrowDownTrayIcon className="h-6 w-6 text-gray-500" />
                </div>
                <h3 className="text-sm font-medium text-gray-300">プレビュー待機中</h3>
                <p className="mt-1 text-xs text-gray-500">左側のフォームに入力して生成ボタンを押してください</p>
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="bg-gray-900 border-t border-gray-800 mt-auto">
        <div className="container mx-auto px-4 py-6 text-center text-xs text-gray-600">
          <p>© {new Date().getFullYear()} BushoryuProject. Powered by Google Gemini.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;