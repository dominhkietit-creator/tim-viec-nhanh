# MOTION GUIDELINES – PORTAL ADMIN & NHÀ TUYỂN DỤNG

> **Nguồn cài đặt:** `frontend/components/portal-motion.module.css` và `frontend/components/portal-shell.module.css`.
> **Nguyên tắc cốt lõi:** Chỉ animate `transform` và `opacity` (không dùng `transition: all`, không gây layout shift, không làm chậm thao tác, thoát nhanh hơn mở, hỗ trợ đầy đủ `prefers-reduced-motion`).

---

## 1. Motion Tokens

```css
--motion-instant: 80ms;   /* Press feedback, popover exit */
--motion-fast: 120ms;     /* Hover, modal/drawer exit, inline error */
--motion-normal: 180ms;   /* Modal enter, page transition, sidebar toggle */
--motion-medium: 240ms;   /* Drawer slide-in, mobile sheet enter */
--motion-slow: 320ms;     /* Reserved for large layout choreography */

--ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
--ease-exit: cubic-bezier(0.4, 0, 1, 1);
```

---

## 2. Quy chuẩn Micro-Interaction theo Component

| Component | Enter / Hover | Press / Active | Loading / Refresh | Exit | Accessibility |
| --- | --- | --- | --- | --- | --- |
| **Button** | Màu nền + shadow nhẹ cho primary (`120ms`) | `scale(0.98)` (`80ms`) | Spinner giữa nút, giữ nguyên chiều rộng, chống double-click | — | `aria-busy`, `:focus-visible` |
| **Modal** | Backdrop fade + `scale(0.975 -> 1)` (`180ms`) | — | Nút xác nhận dùng `loading` | Backdrop & modal fade/scale-out (`120ms --ease-exit`) | Focus trap, Escape, scroll lock bù scrollbar, restore focus |
| **PortalDrawer** | Desktop trượt từ cạnh (`240ms`); Mobile bottom-sheet trượt lên | — | Skeleton bên trong | Trượt ra nhanh (`120ms --ease-exit`) | Focus trap, Escape, scroll lock, restore focus |
| **PortalDropdown** | Opacity + `scale(0.97 -> 1)` theo `transform-origin` (`120ms`) | — | — | Fade-out (`80ms --ease-exit`) | Escape, click outside, restore focus |
| **PortalTooltip** | Delay `120ms`, opacity + `translateY(4px -> 0)` | — | — | Ẩn ngay khi rời focus/hover | `role="tooltip"`, `aria-describedby`, hỗ trợ `focus-visible` |
| **PortalToastHost** | Popover-in góc dưới phải (`120ms`) | — | — | Đóng thủ công hoặc auto-dismiss | Dedupe trùng lặp, `aria-live="polite"`, nút đóng bằng phím |
| **Sidebar & Page** | Active left bar `scaleY`, tooltip khi thu gọn (`90ms` delay), page fade + `6px` slide (`180ms`) | `scale(0.985)` trên nav link | Không remount `PortalShell` | — | Lưu trạng thái thu gọn trong `sessionStorage` |
| **ATS Kanban** | Card hover elevation (`120ms`), drop-zone highlight + placeholder | Dragging `opacity: 0.55`, `scale(0.985)` | Khôi phục cột nếu API lỗi | — | Nút chuyển bước trực tiếp cho mobile & keyboard |

---

## 3. Reduced Motion (`prefers-reduced-motion: reduce`)

Toàn bộ các class trong `portal-motion.module.css` và `portal-shell.module.css` tự động tắt `transition`, `animation` và `transform` khi người dùng bật chế độ giảm chuyển động trên hệ điều hành.
