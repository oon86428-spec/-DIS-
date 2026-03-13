/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from 'react';
import { GoogleGenAI } from "@google/genai";
import { Upload, FileText, Loader2, Copy, CheckCircle2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const GEMINI_MODEL = "gemini-3-flash-preview";

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [result, setResult] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const processImage = async (base64Data: string) => {
    setLoading(true);
    setError(null);
    const now = new Date();
    const timestamp = now.getFullYear().toString().slice(-2) + 
                      (now.getMonth() + 1).toString().padStart(2, '0') + 
                      now.getDate().toString().padStart(2, '0') + 
                      now.getHours().toString().padStart(2, '0') + 
                      now.getMinutes().toString().padStart(2, '0') + 
                      now.getSeconds().toString().padStart(2, '0');

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
      
      const prompt = `
        請讀取這張圖目錄（Drawing Index）的表格資訊。針對圖片中「圖檔」欄位出現的每一個 DWG 檔案名稱，請依照以下邏輯轉換為一列 17 個欄位的文字資料。

        解析規則（針對 DWG 檔名，例如 PCDL220096Z0926C010001A.DWG）：
        1. 去除 .DWG 副檔名。
        2. [工程編號]：第 1-10 碼 (例如 PCDL220096)
        3. [系統別]：第 11 碼 (例如 Z)
        4. [區段代碼]：第 12-15 碼 (例如 0926)
        5. [圖類代碼]：第 16-18 碼 (例如 C01)
        6. [圖號]：第 19-22 碼 (例如 0001)
        7. [版次]：第 23 碼 (例如 A)

        輸出欄位順序（共 17 欄，每欄需以雙引號包住，逗號分隔）：
        1. 固定為 "d"
        2. 文件ID： "C-" + [工程編號] + "-${timestamp}"
        3. 檔案索引ID： "c" + [工程編號] + [區段代碼] + [圖類代碼] + [圖號] + "az" (全部轉小寫)
        4. 固定為 "C"
        5. [工程編號]
        6. [系統別]
        7. [區段代碼]
        8. [圖類代碼]
        9. [圖號]
        10. [版次]
        11. 圖名：對應圖片中該列的「圖名」內容（需包含括號，例如 圖目錄(1/2)）
        12. 固定為 "" (空字串)
        13. 固定為 "宗上科技工程有限公司"
        14. 固定為 "曾宏哲"
        15. 固定為 "2026-02-25"
        16. 固定為 "CCR/21/1146"
        17. 完整路徑： "D:\\PCDL220096竣工圖\\" + [原DWG檔名]

        請直接輸出轉換後的文字，每一行代表一個圖檔的解析結果，不要有任何解釋。
      `;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Data.split(',')[1]
              }
            }
          ]
        }
      });

      setResult(response.text || "未能擷取到文字資訊。");
    } catch (err) {
      console.error(err);
      setError("處理圖片時發生錯誤，請稍後再試。");
    } finally {
      setLoading(false);
    }
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleFile(file);
    }
  }, []);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setImage(base64);
      processImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#141414] font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <header className="mb-12 text-center">
          <motion.h1 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-5xl font-serif italic mb-4"
          >
            圖面資訊擷取工具
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-sm uppercase tracking-widest opacity-60"
          >
            上傳圖目錄照片，自動轉換為結構化文字
          </motion.p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Section */}
          <section>
            <div 
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              className={`
                relative aspect-[4/3] rounded-3xl border-2 border-dashed border-[#141414]/20 
                bg-white flex flex-col items-center justify-center p-8 transition-all
                ${!image ? 'hover:border-[#141414]/40 hover:bg-[#F5F5F0]/50 cursor-pointer' : ''}
              `}
              onClick={() => !image && document.getElementById('fileInput')?.click()}
            >
              <input 
                id="fileInput"
                type="file" 
                className="hidden" 
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              
              {image ? (
                <div className="relative w-full h-full">
                  <img 
                    src={image} 
                    alt="Uploaded preview" 
                    className="w-full h-full object-contain rounded-xl"
                  />
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setImage(null);
                      setResult("");
                    }}
                    className="absolute top-4 right-4 bg-white/80 backdrop-blur-sm p-2 rounded-full shadow-md hover:bg-white transition-colors"
                  >
                    重新上傳
                  </button>
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 bg-[#141414]/5 rounded-full flex items-center justify-center mb-6">
                    <Upload className="w-8 h-8 opacity-40" />
                  </div>
                  <p className="text-lg font-medium mb-2">拖曳檔案至此</p>
                  <p className="text-sm opacity-50">或點擊選擇圖片檔案</p>
                </>
              )}
            </div>
          </section>

          {/* Result Section */}
          <section className="flex flex-col">
            <div className="flex-1 bg-white rounded-3xl shadow-sm border border-[#141414]/5 flex flex-col overflow-hidden">
              <div className="p-6 border-bottom border-[#141414]/5 flex items-center justify-between bg-[#141414]/[0.02]">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 opacity-60" />
                  <span className="font-serif italic text-sm">擷取結果</span>
                </div>
                {result && (
                  <button 
                    onClick={copyToClipboard}
                    className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider hover:opacity-60 transition-opacity"
                  >
                    {copied ? (
                      <><CheckCircle2 className="w-4 h-4 text-green-600" /> 已複製</>
                    ) : (
                      <><Copy className="w-4 h-4" /> 複製內容</>
                    )}
                  </button>
                )}
              </div>

              <div className="flex-1 p-6 relative min-h-[300px]">
                <AnimatePresence mode="wait">
                  {loading ? (
                    <motion.div 
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm z-10"
                    >
                      <Loader2 className="w-10 h-10 animate-spin mb-4 opacity-40" />
                      <p className="text-sm font-serif italic opacity-60">正在分析圖面資訊...</p>
                    </motion.div>
                  ) : error ? (
                    <motion.div 
                      key="error"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center h-full text-red-500"
                    >
                      <AlertCircle className="w-10 h-10 mb-4" />
                      <p className="text-sm">{error}</p>
                    </motion.div>
                  ) : result ? (
                    <motion.div 
                      key="result"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="h-full"
                    >
                      <textarea 
                        readOnly
                        value={result}
                        className="w-full h-full resize-none font-mono text-xs bg-transparent border-none focus:ring-0 p-0 leading-relaxed"
                      />
                    </motion.div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full opacity-20">
                      <FileText className="w-16 h-16 mb-4" />
                      <p className="text-sm italic font-serif">尚未處理任何圖片</p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </section>
        </div>

        <footer className="mt-16 pt-8 border-t border-[#141414]/10 text-center">
          <p className="text-[10px] uppercase tracking-[0.2em] opacity-40">
            Powered by Google Gemini AI & React
          </p>
        </footer>
      </div>
    </div>
  );
}
