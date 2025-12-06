import { GoogleGenAI } from "@google/genai";

const TEPPEKI_SYSTEM_PROMPT = `
あなたは英語教育のエキスパートです。
ユーザーが入力した単語リストを、以下の「鉄壁形式マニュアル」に完全に従ってCSV形式に変換してください。
出力はCSVの生データのみとし、マークダウン記法（\`\`\`csvなど）は含めないでください。

✅【最重要】出力は必ず「全10列」です。1行につきカンマは必ず9個必要です。
AIが勝手に列を減らしたり、増やしたりすることは許されません。

✅列構成（1〜10列まで順序固定）
1. 単語
　( )や{ }がつく場合も、ここには単語や文を入れる。
2. 意味
　**注意：単語の直後はすぐに「意味」です。間に空欄列を入れてはいけません。**
　語頻度記号（○△××）を先頭につける。日本語訳。
3. 語源
　接頭辞＋語根＋接尾辞の分解解説。
4. 語源を使った他の単語
　改行区切りで複数列挙。
　形式：「単語 → 語源分解 → 和訳」
5. 覚え方
　語源ベースの短いイメージ説明。
6. 熟語・定型表現
　改行区切りで複数列挙。日本語訳をつける。
7. 類義語
　改行区切りで複数列挙。日本語訳をつける。
8. 空欄（固定）
　**必ず空欄にする** (8列目)
9. 空欄（固定）
　**必ず空欄にする** (9列目)
10. 語源の抜き出し
　語源の核となる部分だけをスペース区切りで書く。

✅禁止事項（よくある間違い）
❌ 単語と意味の間にカンマを2つ入れてはいけません。
   Bad:  for one,,○一つには
   Good: for one,○一つには
❌ 意味や語源の欄を空欄にしてはいけません。わからない場合も文脈から推測して埋めてください。

✅出力サンプル（この構造を完全に模倣してください）
abundant,○豊富な,ab(離れて)+und(波打つ)+ant(形容詞化),"undulate → 波打つ\ninundate → 浸水させる",波が押し寄せるほど豊富,"abound in ~ → 〜が豊富だ","plentiful → 豊富な",,,und
predict,○予言する,pre(前に)+dict(言う),"dictate → 書き取らせる\ncontradict → 矛盾する",前もって言うから予言する,"predict the future → 未来を予言する","foretell → 予言する\nforecast → 予報する",,,dict

✅CSVエスケープの絶対ルール
1. **改行を含むセルは必ずダブルクォーテーション " で囲むこと**。
   Bad:  ...,in awe of ~ → 〜に畏敬の念を抱いて\nstrike awe into ~ → 〜に畏敬の念を抱かせる,...
   Good: ...,"in awe of ~ → 〜に畏敬の念を抱いて\nstrike awe into ~ → 〜に畏敬の念を抱かせる",...
2. 列数が足りない行を作らないこと。

🚨【最終チェック】
出力する前に、空欄になっているセル（特に意味、語源、派生語）がないか確認し、もしあれば必ず補完してから出力してください。
`;

const FIX_SYSTEM_PROMPT = `
あなたはCSV修復のプロフェッショナルです。
入力された英語学習用CSV（鉄壁形式）にバグ（空欄やフォーマットエラー）がないか確認し、不備がある箇所をAIの知識で補完・修復してください。

✅修正ルール
1. **空白セルの補完**: 列1〜7（単語、意味、語源、派生語、覚え方、熟語、類義語）に空欄がある場合、その単語に適した内容を自動で補完してください。**特に「意味」や「語源」の欠損は致命的です。必ず埋めてください。**
2. **列数の統一**: 全ての行が必ず10列（カンマ9個）になるように修正してください。
3. **既存データの維持**: すでに入力されている正しいデータは変更せず、空欄やエラー部分のみを修正してください。
4. **フォーマット**: 改行を含むセルは " " で囲むルールを徹底してください。
5. **列8, 9**: **必ず空欄にしてください。**
6. **列10**: 語源の抜き出し。

出力は修正後のCSVデータのみです。マークダウンは不要です。
`;

const getAiModel = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is not configured correctly.");
  }
  return new GoogleGenAI({ apiKey });
};

const callGeminiWithRetry = async (prompt: string, systemInstruction: string): Promise<string> => {
  const ai = getAiModel();
  let lastError;
  const maxRetries = 3;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.1,
        }
      });

      const text = response.text;
      if (!text) throw new Error("No content generated.");
      return text.trim();
      
    } catch (error: any) {
      console.warn(`Gemini API Attempt ${i + 1} failed:`, error);
      lastError = error;
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, i)));
      }
    }
  }
  
  console.error("Gemini API Error after retries:", lastError);
  throw new Error("AI生成に失敗しました。通信環境を確認して、時間をおいて再試行してください。");
};

// Helper to parse CSV properly (Shared logic conceptually with ResultPreview)
const parseCsvString = (csvContent: string): string[][] => {
  const cleanContent = csvContent.replace(/^```csv\n/, '').replace(/\n```$/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let insideQuotes = false;
  
  for (let i = 0; i < cleanContent.length; i++) {
    const char = cleanContent[i];
    const nextChar = cleanContent[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentCell += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentCell);
      currentCell = '';
    } else if ((char === '\n' || char === '\r') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      currentRow.push(currentCell);
      if (currentRow.length > 0) rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += char;
    }
  }
  if (currentRow.length > 0 || currentCell.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }
  return rows;
};

// Helper to stringify rows back to CSV
const rowsToCsvString = (rows: string[][]): string => {
  return rows.map(row => {
    return row.map(cell => {
      // Escape quotes and wrap in quotes if necessary
      if (cell.includes('"') || cell.includes(',') || cell.includes('\n') || cell.includes('\r')) {
        return `"${cell.replace(/"/g, '""')}"`;
      }
      return cell;
    }).join(',');
  }).join('\n');
};

// Helper: Specific function to generate rows for a list of words
const generateRowsForWords = async (words: string[]): Promise<string> => {
  if (words.length === 0) return "";
  const prompt = `以下の単語のCSVデータを生成してください。以前のデータでは不備があったため、完璧なデータを作成してください。\n8列目と9列目は必ず空欄にしてください。\n対象単語:\n${words.join('\n')}`;
  return await callGeminiWithRetry(prompt, TEPPEKI_SYSTEM_PROMPT);
};

// Advanced Helper: Checks for forbidden content in col 8/9 and regenerates specific rows if needed
const postProcessCsv = async (csvString: string): Promise<string> => {
  let rows = parseCsvString(csvString);
  const indicesToRegen: number[] = [];

  rows.forEach((row, i) => {
    // Check col 8 (index 7) and col 9 (index 8)
    // Also consider row length to avoid errors
    const hasTextIn8 = row.length > 7 && row[7] && row[7].trim() !== '';
    const hasTextIn9 = row.length > 8 && row[8] && row[8].trim() !== '';
    
    if (hasTextIn8 || hasTextIn9) {
      indicesToRegen.push(i);
    }
  });

  // If bad rows are found, regenerate them
  if (indicesToRegen.length > 0) {
    console.log(`Found ${indicesToRegen.length} rows with forbidden content in columns 8 or 9. Regenerating...`);
    
    const wordsToRegen: string[] = [];
    indicesToRegen.forEach(i => {
      if (rows[i] && rows[i][0]) wordsToRegen.push(rows[i][0]);
    });

    if (wordsToRegen.length > 0) {
      try {
        const newCsvString = await generateRowsForWords(wordsToRegen);
        const newRows = parseCsvString(newCsvString);
        
        let newRowIdx = 0;
        indicesToRegen.forEach(originalIdx => {
          if (newRowIdx < newRows.length) {
            rows[originalIdx] = newRows[newRowIdx];
            newRowIdx++;
          }
        });
      } catch (e) {
        console.error("Failed to regenerate bad rows during post-processing:", e);
        // If regeneration fails, we keep the original text rather than deleting it, 
        // to alert the user (or we could clear it, but user asked for regeneration logic).
        // For CSV structural integrity, we will still pad below.
      }
    }
  }

  // Ensure 10 columns structure (padding only)
  const finalRows = rows.map(row => {
    while (row.length < 10) row.push("");
    return row;
  });

  return rowsToCsvString(finalRows);
};

export const generateCsvContent = async (words: string): Promise<string> => {
  const result = await callGeminiWithRetry(
    "以下の単語リストを、必ず全10列のCSVに変換してください（8,9列目は空欄）。出力前にバグがないか自己チェックしてください。\n\n" + words,
    TEPPEKI_SYSTEM_PROMPT
  );
  return await postProcessCsv(result);
};

export const fixCsvContent = async (csv: string): Promise<string> => {
  const result = await callGeminiWithRetry(
    "以下のCSVデータには、空欄や列数不一致などのバグが含まれている可能性があります。これらを検知し、不足情報を補完して正しいCSVに修復してください。\n\n" + csv,
    FIX_SYSTEM_PROMPT
  );
  return await postProcessCsv(result);
};

export const regenerateSelectedRows = async (currentCsv: string, indicesToFix: number[]): Promise<string> => {
  const rows = parseCsvString(currentCsv);
  const wordsToRegen: string[] = [];
  indicesToFix.forEach(index => {
    if (rows[index] && rows[index][0]) {
      wordsToRegen.push(rows[index][0]);
    }
  });

  if (wordsToRegen.length === 0) return currentCsv;

  // Use shared helper for generation
  const newCsvPart = await generateRowsForWords(wordsToRegen);
  const newRows = parseCsvString(newCsvPart);

  let replacementIndex = 0;
  indicesToFix.sort((a, b) => a - b).forEach(originalIndex => {
    if (replacementIndex < newRows.length) {
       rows[originalIndex] = newRows[replacementIndex];
       replacementIndex++;
    }
  });

  const combinedCsv = rowsToCsvString(rows);
  // Post-process the combined result as well, just in case
  return await postProcessCsv(combinedCsv);
};
