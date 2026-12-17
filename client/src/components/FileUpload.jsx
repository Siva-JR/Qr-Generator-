import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { FiUploadCloud } from "react-icons/fi";
import toast, { Toaster } from "react-hot-toast";
import axios from "axios";
import QRDisplay from "./QRDisplay";

const MAX_BYTES = 25 * 1024 * 1024; // free-plan limit per file

function FileUpload() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileUrl, setFileUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [accessCode, setAccessCode] = useState(() => {
    try { return localStorage.getItem("tnqr-access-code") || ""; } catch { return ""; }
  });

  const onDrop = (acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
      toast.success("File selected successfully");
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
  });

  const uploadFile = async () => {
    if (!selectedFile) {
      toast.error("Please select a file");
      return;
    }

    if (!accessCode.trim()) {
      toast.error("Please enter the access code");
      return;
    }
    if (selectedFile.size > MAX_BYTES) {
      toast.error("File is too large (maximum 25 MB)");
      return;
    }

    try {
      setLoading(true);
      setProgress(0);
      try { localStorage.setItem("tnqr-access-code", accessCode.trim()); } catch { /* ignore */ }

      const response = await axios.post(
        `/upload?name=${encodeURIComponent(selectedFile.name)}`,
        selectedFile,
        {
          headers: {
            "Content-Type": selectedFile.type || "application/octet-stream",
            "X-Upload-Key": accessCode.trim(),
          },
          onUploadProgress: (e) => {
            if (e.total) setProgress(Math.round((e.loaded / e.total) * 100));
          },
        }
      );

      setFileUrl(response.data.fileUrl);
      toast.success("File uploaded successfully!");
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.status === 401
          ? "Wrong access code"
          : error.response?.data?.message || "Upload failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Toaster position="top-right" />

      <div className="space-y-6">
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition
          ${
            isDragActive
              ? "border-blue-600 bg-blue-50"
              : "border-gray-300 hover:border-blue-500"
          }`}
        >
          <input {...getInputProps()} />

          <FiUploadCloud className="mx-auto text-blue-600" size={60} />

          <h2 className="text-xl font-semibold mt-4">
            Drag & Drop your file
          </h2>

          <p className="text-gray-500 mt-2">
            or click here to browse
          </p>

          {selectedFile && (
            <p className="mt-4 font-medium text-green-600">
              Selected: {selectedFile.name}
            </p>
          )}
        </div>

        <input
          type="password"
          value={accessCode}
          onChange={(e) => setAccessCode(e.target.value)}
          placeholder="Access code"
          autoComplete="off"
          className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:border-blue-500"
        />

        <button
          onClick={uploadFile}
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-semibold transition disabled:opacity-50"
        >
          {loading ? `Uploading... ${progress}%` : "Upload File"}
        </button>

        {fileUrl && <QRDisplay fileUrl={fileUrl} />}
      </div>
    </>
  );
}

export default FileUpload;