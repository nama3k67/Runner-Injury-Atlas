/** INJ-8: what the text is and who wrote it, never that a professional checked it (ADR 0019). */
export function PageNote() {
  return (
    <p className="mt-8 mb-0 text-[14px] text-muted" data-testid="page-note">
      Nội dung được tổng hợp từ các nghiên cứu, mang tính chất tham khảo, do một runner tự tìm hiểu
      viết ra. Không thay cho việc đi khám.
    </p>
  );
}
