import React, { useMemo } from 'react';

interface ResultPreviewProps {
  csvContent: string;
  selectionMode?: boolean;
  selectedIndices?: Set<number>;
  onToggleRow?: (index: number) => void;
}

export const ResultPreview: React.FC<ResultPreviewProps> = ({ 
  csvContent, 
  selectionMode = false, 
  selectedIndices = new Set(), 
  onToggleRow 
}) => {
  const { previewRows, totalRows } = useMemo(() => {
    // Robust CSV parsing to handle quoted newlines
    const cleanContent = csvContent.replace(/^```csv\n/, '').replace(/\n```$/, '');
    
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let insideQuotes = false;
    
    // Iterate through characters to parse correctly
    for (let i = 0; i < cleanContent.length; i++) {
      const char = cleanContent[i];
      const nextChar = cleanContent[i + 1];

      if (char === '"') {
        if (insideQuotes && nextChar === '"') {
          // Handle escaped quote ("")
          currentCell += '"';
          i++; // Skip the next quote
        } else {
          // Toggle quote state
          insideQuotes = !insideQuotes;
        }
      } else if (char === ',' && !insideQuotes) {
        // End of cell
        currentRow.push(currentCell);
        currentCell = '';
      } else if ((char === '\n' || char === '\r') && !insideQuotes) {
        // End of row
        if (char === '\r' && nextChar === '\n') {
           i++;
        }
        currentRow.push(currentCell);
        if (currentRow.length > 0) { 
            rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
    
    // Push the last row if exists
    if (currentRow.length > 0 || currentCell.length > 0) {
      currentRow.push(currentCell);
      rows.push(currentRow);
    }

    // Filter out completely empty rows
    const validRows = rows.filter(row => row.some(cell => cell.trim() !== ''));

    return {
        previewRows: validRows, // Return all rows
        totalRows: validRows.length
    };
  }, [csvContent]);

  return (
    <div className="flex-grow flex flex-col overflow-hidden bg-gray-800 rounded-lg border border-gray-700">
      <div className="p-3 bg-gray-700 border-b border-gray-600 text-xs font-semibold text-gray-400 uppercase tracking-wider flex justify-between items-center">
        <span>全プレビュー ({totalRows}行)</span>
        {selectionMode ? (
          <span className="text-indigo-300 font-bold bg-indigo-900/50 px-2 py-1 rounded">修正したい行を選択してください</span>
        ) : (
          <span className="text-gray-500">横にスクロールして全10列を確認できます</span>
        )}
      </div>
      <div className="overflow-x-auto p-4 custom-scrollbar flex-grow">
        <table className="min-w-max text-xs text-left whitespace-nowrap border-collapse">
          <thead className="bg-gray-700 sticky top-0 z-10">
            <tr>
              {selectionMode && (
                <th className="p-2 border-b border-gray-600 w-[30px] bg-gray-700">
                  <span className="sr-only">選択</span>
                </th>
              )}
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[100px]">1. 単語</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[150px]">2. 意味</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[120px]">3. 語源</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[200px]">4. 派生語</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[150px]">5. 覚え方</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[150px]">6. 熟語</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[150px]">7. 類義語</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-500 bg-gray-700 w-[50px]">8. 空</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-500 bg-gray-700 w-[50px]">9. 空</th>
              <th className="p-2 border-b border-gray-600 font-bold text-gray-300 bg-gray-700 min-w-[80px]">10. 語源抜出</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700 bg-gray-800">
            {previewRows.map((row, idx) => {
              const isSelected = selectedIndices.has(idx);
              return (
                <tr 
                  key={idx} 
                  className={`
                    transition-colors 
                    ${selectionMode ? 'cursor-pointer hover:bg-indigo-900/30' : 'hover:bg-gray-700/50'}
                    ${isSelected ? 'bg-indigo-900/50' : ''}
                  `}
                  onClick={() => selectionMode && onToggleRow && onToggleRow(idx)}
                >
                  {selectionMode && (
                    <td className="p-2 border-r border-gray-700 text-center">
                      <input 
                        type="checkbox" 
                        checked={isSelected}
                        readOnly
                        className="h-4 w-4 text-indigo-500 focus:ring-indigo-400 border-gray-600 rounded cursor-pointer bg-gray-700 pointer-events-none"
                      />
                    </td>
                  )}
                  {/* 1. 単語 */}
                  <td className="p-2 border-r border-gray-700 font-mono text-indigo-400 font-bold">{row[0]}</td>
                  {/* 2. 意味 */}
                  <td className="p-2 border-r border-gray-700 whitespace-normal min-w-[150px] text-gray-300">{row[1]}</td>
                  {/* 3. 語源 */}
                  <td className="p-2 border-r border-gray-700 text-gray-400">{row[2]}</td>
                  {/* 4. 派生語 (改行あり) */}
                  <td className="p-2 border-r border-gray-700 whitespace-pre-wrap min-w-[200px] text-gray-400 text-[10px] leading-tight">{row[3]}</td>
                  {/* 5. 覚え方 */}
                  <td className="p-2 border-r border-gray-700 whitespace-normal min-w-[150px] text-gray-400">{row[4]}</td>
                  {/* 6. 熟語 (改行あり) */}
                  <td className="p-2 border-r border-gray-700 whitespace-pre-wrap min-w-[150px] text-gray-400 text-[10px] leading-tight">{row[5]}</td>
                  {/* 7. 類義語 (改行あり) */}
                  <td className="p-2 border-r border-gray-700 whitespace-pre-wrap min-w-[150px] text-gray-400 text-[10px] leading-tight">{row[6]}</td>
                  {/* 8. 空欄 */}
                  <td className="p-2 border-r border-gray-700 bg-gray-800/50 text-center text-gray-600">{row[7]}</td>
                  {/* 9. 空欄 */}
                  <td className="p-2 border-r border-gray-700 bg-gray-800/50 text-center text-gray-600">{row[8]}</td>
                  {/* 10. 語源抜出 */}
                  <td className="p-2 font-mono text-xs text-center text-emerald-500">{row[9]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};