# Quy chuẩn giao diện Admin và Employer

Tài liệu này là điểm bắt đầu cho các Agent phát triển trong `/admin/**` và `/recruiter/**`. Hai portal dùng `PortalShell` riêng; không sửa Candidate `AppShell`, `globals.css` hoặc các component ứng viên để tạo khác biệt cho portal.

## Cấu trúc

- `app/admin/layout.js` và `app/recruiter/layout.js`: bọc route bằng `PortalShell` và khai báo role.
- `components/portal-shell.jsx`: sidebar nhóm chức năng, active route, breadcrumb, menu tài khoản, route guard client và trạng thái 403/404/error/loading.
- `components/portal-shell.module.css`: tokens và chuyển động chỉ áp dụng bên trong portal. Thêm style portal tại đây, không thêm selector toàn cục.
- `components/portal-ui.jsx`: entry point cho primitives dùng chung của Admin và Employer.
- `components/ui.jsx`: primitives nền hiện có. Portal UI re-export các component phù hợp nhưng không thay đổi giao diện hiện tại của component đó.
- `lib/nav.js`: một nguồn dữ liệu cho URL, nhãn, icon và badge của sidebar.

## Component

Import từ entry point portal:

```jsx
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PortalBarChart,
  PortalDropdown,
  PortalDrawer,
  PortalEmptyState,
  PortalErrorState,
  PortalPagination,
  PortalSkeleton,
  PortalStatCard,
  PortalToastHost,
  PortalTooltip,
  Select,
  Table,
  Tabs,
} from "@/components/portal-ui";
```

- `Button`: dùng `variant="primary|secondary|danger|dangerSoft|soft|ghost"`, `size="sm|md|lg"`; thao tác phải có handler hoặc `href` thực.
- `Input`, `Select`, `Textarea`: truyền `label`, `hint`, `error`, `required`; không bỏ nhãn truy cập.
- `Modal`: xác nhận hoặc nhập dữ liệu trong tác vụ ngắn; dùng `PortalDrawer` cho nội dung dài, lọc hoặc chi tiết trên mobile.
- `Table`, `Th`, `Td`: bọc bảng dữ liệu; bảng rộng được cuộn ngang. Dùng `PortalPagination` khi API trả `totalPages`.
- `Badge`/`StatusBadge`, `Tabs`, `PortalDropdown`, `PortalTooltip`: dùng cho phân loại, lọc và hành động phụ; không đặt nội dung quan trọng chỉ trong tooltip.
- `PortalSkeleton`, `PortalEmptyState`, `PortalErrorState`: phân biệt rõ loading, dữ liệu rỗng và lỗi; lỗi có `onRetry` khi có thể thử lại.
- `PortalStatCard` và `PortalBarChart`: thẻ KPI/biểu đồ SVG/CSS nhẹ hiện có; không thêm thư viện chart chỉ cho biểu đồ cơ bản.
- `PortalToastHost` đã được mount trong root `Providers`. Không mount thêm lần nữa trong page/layout.

Ví dụ pagination:

```jsx
<PortalPagination page={page} totalPages={data.totalPages} onPageChange={setPage} />
```

Ví dụ trạng thái dữ liệu:

```jsx
if (loading) return <PortalSkeleton lines={5} />;
if (error) return <PortalErrorState description={error} onRetry={reload} />;
if (!rows.length) return <PortalEmptyState title="Chưa có dữ liệu" description="Kết quả sẽ hiển thị tại đây." />;
```

## Design tokens

Tokens được định nghĩa trên `.root` trong `portal-shell.module.css`, giới hạn trong hai portal:

- `--portal-canvas`, `--portal-surface`, `--portal-ink`, `--portal-muted`, `--portal-line`: nền, surface, chữ và viền.
- `--portal-accent`, `--portal-accent-soft`: màu vai trò; Admin dùng tím chàm, Employer dùng xanh teal.
- `--portal-font-body`: Plus Jakarta Sans từ root layout hiện tại.
- `--portal-font-size-xs`, `--portal-font-size-sm`: thang chữ nhỏ; heading dùng utility Tailwind tại page.
- `--portal-space-1` đến `--portal-space-4`: nhịp khoảng cách 4/8/12/16px.
- `--portal-radius-control`, `--portal-radius-card`, `--portal-shadow-popover`: control, card và lớp nổi.

Ưu tiên utility Tailwind hiện dùng trong portal và token scoped. Không thêm `:root`, selector `body`, reset CSS hoặc token dùng chung vào `globals.css` cho một portal feature.

## Layout, route và quyền

- Thêm mục điều hướng vào `lib/nav.js`, rồi đặt URL vào group phù hợp trong `GROUPS` của `portal-shell.jsx`. Breadcrumb tự lấy từ item route dài nhất; thêm nhãn vào `ROUTE_LABELS` cho route con không có nav item.
- `PortalShell` điều hướng chưa đăng nhập về `/login?next=...`, sai role về `/forbidden`. Đây là guard trải nghiệm phía client, không thay thế backend `@PreAuthorize` và kiểm tra quyền sở hữu dữ liệu.
- `app/admin/loading.js`, `app/recruiter/loading.js` hiển thị skeleton route; `error.js` phải là Client Component theo Next.js 16 và dùng prop `retry`; `not-found.js` giữ 404 theo từng portal.
- Giữ component portal ở `components/portal-*`. Không đổi root layout, app shell của candidate, candidate stylesheet hoặc global styles nếu chưa được phê duyệt.

## Responsive và tương tác

- Sidebar desktop có chế độ thu gọn; dưới 1024px dùng drawer điều hướng. Drawer đóng khi chọn route, bấm nền hoặc nhấn Escape.
- Bảng có cuộn ngang; toolbar và action phải wrap trên mobile. Ưu tiên action chính hiển thị, action phụ đưa vào dropdown.
- Tôn trọng `prefers-reduced-motion`; animation ngắn, không dùng chuyển động làm điều kiện để đọc nội dung.
- Dùng `aria-current`, nhãn accessible, trạng thái focus rõ và `role` phù hợp. Mọi nút phải hoạt động, disabled có lý do, hoặc thể hiện rõ chưa khả dụng.

## Checklist khi thêm trang

1. Page chỉ gọi API/service thật; không dùng fixture giả làm kết quả thành công.
2. Có loading, error/retry và empty state riêng; form giữ nội dung khi API lỗi.
3. Mutation chờ backend xác nhận rồi mới cập nhật trạng thái; thao tác nhạy cảm có xác nhận phù hợp.
4. Kiểm tra role/ownership ở backend, pagination/filtering theo API và không hiển thị PII trước điều kiện cho phép.
5. Chạy `npm run lint`, `npm test`, `npm run build` trong `frontend`; rà soát diff bảo đảm không chạm candidate hoặc global style.
