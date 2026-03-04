"use client";

/**
 * 文件上传组件 - 支持拖拽上传 CSV/Excel/JSON
 */
import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileSpreadsheet, FileText, AlertCircle } from "lucide-react";
import { cn, formatFileSize } from "@/lib/utils";

interface FileUploadProps {
  onFileAccepted: (file: File) => void;
  isLoading?: boolean;
}

const ACCEPTED_TYPES = {
  "text/csv": [".csv"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "application/vnd.ms-excel": [".xls"],
  "application/json": [".json"],
};

const FileUpload: React.FC<FileUploadProps> = ({ onFileAccepted, isLoading = false }) => {
  const [error, setError] = useState<string | null>(null);

  const handleDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: unknown[]) => {
      setError(null);

      if (rejectedFiles.length > 0) {
        setError("不支持的文件格式，请使用 CSV、Excel 或 JSON 文件");
        return;
      }

      if (acceptedFiles.length > 0) {
        onFileAccepted(acceptedFiles[0]);
      }
    },
    [onFileAccepted]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } =
    useDropzone({
      onDrop: handleDrop,
      accept: ACCEPTED_TYPES,
      maxFiles: 1,
      maxSize: 50 * 1024 * 1024, // 50MB
      disabled: isLoading,
    });

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith(".csv")) return <FileText className="w-5 h-5" />;
    return <FileSpreadsheet className="w-5 h-5" />;
  };

  return (
    <div className="w-full">
      <div
        {...getRootProps()}
        role="button"
        tabIndex={0}
        aria-label="拖拽或点击上传数据文件"
        className={cn(
          "relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300",
          "hover:border-primary-400 hover:bg-primary-50/50",
          isDragActive && "border-primary-500 bg-primary-50 scale-[1.02]",
          isDragReject && "border-red-400 bg-red-50",
          isLoading && "opacity-50 cursor-not-allowed",
          !isDragActive && !isDragReject && "border-dark-300 dark:border-dark-600 bg-white/50 dark:bg-dark-800/50"
        )}
      >
        <input {...getInputProps()} />

        <div className="flex flex-col items-center gap-4">
          <div
            className={cn(
              "w-16 h-16 rounded-2xl flex items-center justify-center transition-colors",
              isDragActive ? "bg-primary-100 dark:bg-primary-900/50" : "bg-dark-100 dark:bg-dark-700"
            )}
          >
            <Upload
              className={cn(
                "w-8 h-8 transition-colors",
                isDragActive ? "text-primary-600" : "text-dark-400"
              )}
            />
          </div>

          {isDragActive ? (
            <p className="text-lg font-medium text-primary-600">
              释放文件开始分析 ✨
            </p>
          ) : (
            <>
              <div>
                <p className="text-lg font-medium text-dark-700 dark:text-dark-200">
                  拖拽文件到此处，或点击选择文件
                </p>
                <p className="text-sm text-dark-400 mt-1">
                  支持 CSV、Excel (.xlsx/.xls)、JSON 格式，最大 50MB
                </p>
              </div>
            </>
          )}

          <div className="flex items-center gap-3 mt-2">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-medium">
              {getFileIcon("file.csv")} CSV
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium">
              {getFileIcon("file.xlsx")} Excel
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-medium">
              {getFileIcon("file.json")} JSON
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 text-red-600 text-sm bg-red-50 px-4 py-2 rounded-lg">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default FileUpload;
