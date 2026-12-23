import { FunctionComponent, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { X } from "lucide-react";

interface QrModalProps {
  value: string;
  title: string;
  onClose: () => void;
}

const QrModal: FunctionComponent<QrModalProps> = ({ value, title, onClose }) => {
  // The browser's own dialog keeps the focus inside, closes on Escape and gives the focus back
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={`QR code of ${title}`}
      className="w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white shadow-2xl animate-fade-in backdrop:bg-slate-900/60 backdrop:backdrop-blur-sm dark:bg-slate-800"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className="relative p-6">
        <button
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-1 text-slate-500 dark:text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          <X size={20} />
        </button>
        <h3 className="mb-4 text-center text-lg font-semibold text-slate-800 dark:text-slate-100">
          {title}
        </h3>
        <div className="flex justify-center rounded-xl bg-white p-4">
          <QRCodeSVG value={value} size={200} title={`QR code of ${title}`} />
        </div>
        <p className="mt-4 break-words text-center text-sm text-slate-500 dark:text-slate-400">
          {value}
        </p>
      </div>
    </dialog>
  );
};

export default QrModal;
