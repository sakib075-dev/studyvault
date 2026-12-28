import { useEffect, useRef } from 'react'

export default function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onClose={onClose} className="m-auto max-h-[90vh] w-[min(28rem,92vw)] rounded-xl border border-(--line) bg-(--panel) p-5 text-(--text) backdrop:bg-black/60">{children}</dialog>
}
