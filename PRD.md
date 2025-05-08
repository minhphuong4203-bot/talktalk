**Tài liệu Yêu cầu Sản phẩm (Product Requirements Document): Ứng dụng Chat Thời gian thực ("ChatApp")**

**Phiên bản:** 1.0
**Ngày:** 2025-04-30
**Tác giả:** [Nhóm 6 - Công nghệ mới]

**1. Giới thiệu**

Tài liệu này mô tả các yêu cầu cho "ChatApp," một ứng dụng nhắn tin thời gian thực. Ứng dụng sẽ cho phép người dùng đăng ký, kết nối với bạn bè và tham gia vào các cuộc trò chuyện một-một và nhóm. Backend sẽ được xây dựng bằng `Node.js`, `TypeScript`, `Prisma` ORM với cơ sở dữ liệu `PostgreSQL`, và `Socket.IO` cho giao tiếp thời gian thực. Frontend sẽ là một ứng dụng web được xây dựng bằng `Next.js` và `TypeScript`.

**2. Mục tiêu và Mục đích**

*   **Mục tiêu chính:** Cung cấp trải nghiệm chat đáng tin cậy, thời gian thực và thân thiện với người dùng.
*   **Mục đích:**
    *   Cho phép người dùng đăng ký và quản lý hồ sơ của họ.
    *   Cho phép người dùng tìm và kết nối với những người dùng khác thông qua lời mời kết bạn (`friend requests`).
    *   Tạo điều kiện nhắn tin thời gian thực một-một và nhóm.
    *   Hỗ trợ gửi tin nhắn văn bản và tệp đính kèm đa phương tiện (`media attachments`).
    *   Cung cấp các tính năng nhắn tin thiết yếu như thông báo đã đọc (`read receipts`), chỉnh sửa (`editing`), xóa (`deleting`), trả lời (`replies`), và thích (`likes`).
    *   Đảm bảo kiến trúc có khả năng mở rộng và bảo trì bằng cách sử dụng tech stack đã chỉ định.

**3. Đối tượng Mục tiêu**

*   Người dùng phổ thông tìm kiếm một ứng dụng chat dựa trên web hiện đại để giao tiếp cá nhân với bạn bè và nhóm.
*   Người dùng quen thuộc với các giao diện chat tiêu chuẩn tương tự như WhatsApp, Telegram hoặc Discord.

**4. Yêu cầu Chức năng (Tính năng - Features)**

Dựa trên `Prisma schema` được cung cấp và các tính năng tiêu chuẩn của ứng dụng chat:

**4.1. User Authentication & Authorization (Xác thực & Phân quyền Người dùng)**

*   **FR-AUTH-01:** Người dùng phải có thể đăng ký bằng địa chỉ `email` hoặc số điện thoại (`phoneNumber` - phải là duy nhất) và một `password`.
*   **FR-AUTH-02:** `Password` phải được băm (hashed) một cách an toàn trước khi lưu trữ vào database.
*   **FR-AUTH-03:** Người dùng phải có thể đăng nhập (log in) bằng `email`/`phoneNumber` đã đăng ký và `password`.
*   **FR-AUTH-04:** Triển khai quản lý phiên (session management) (ví dụ: `JWT` tokens) để giữ người dùng đăng nhập.
*   **FR-AUTH-05:** Cung cấp cơ chế đăng xuất (log out).
*   **FR-AUTH-06:** (Tùy chọn - dựa trên `isVerified`) Triển khai quy trình xác minh `email`/điện thoại khi đăng ký. Người dùng chưa xác minh có thể bị hạn chế chức năng.
*   **FR-AUTH-07:** Bảo vệ các `API endpoints` và các sự kiện (`events`) `Socket.IO`, đảm bảo chỉ những người dùng đã được xác thực (authenticated users) mới có thể thực hiện các hành động liên quan đến tài khoản của họ.

**4.2. Quản lý Hồ sơ Người dùng (User Profile Management)**

*   **FR-PROF-01:** Người dùng phải có một hồ sơ chứa tên (`name`), `email` duy nhất, `phoneNumber` duy nhất và ngày tạo (`createdAt`).
*   **FR-PROF-02:** Người dùng phải có thể xem hồ sơ của chính mình.
*   **FR-PROF-03:** Người dùng phải có thể cập nhật tên (`name`), tiểu sử (`bio`), và ảnh đại diện (`avatar` - yêu cầu chức năng tải ảnh lên).
*   **FR-PROF-04:** Người dùng có thể xem hồ sơ cơ bản (tên, avatar, bio) của bạn bè hoặc những người dùng mà họ chia sẻ cuộc trò chuyện.

**4.3. Quản lý Danh bạ (Bạn bè - Friends)**

*   **FR-CNT-01:** Người dùng phải có thể tìm kiếm người dùng khác (ví dụ: bằng `email` hoặc `phoneNumber` - cân nhắc vấn đề riêng tư).
*   **FR-CNT-02:** Người dùng phải có thể gửi lời mời kết bạn (`FriendRequest` - trạng thái `PENDING`) đến người dùng khác.
*   **FR-CNT-03:** Người dùng phải có thể xem các lời mời kết bạn đến (`incoming friend requests`).
*   **FR-CNT-04:** Người dùng phải có thể chấp nhận (`ACCEPTED`) hoặc từ chối (`REJECTED`) lời mời kết bạn đến (`FriendRequest`).
*   **FR-CNT-05:** Người dùng phải có thể xem danh sách bạn bè đã được chấp nhận (suy ra từ `FriendRequest` đã `ACCEPTED` hoặc ngầm định qua các cuộc trò chuyện không phải nhóm được chia sẻ).
*   **FR-CNT-06:** (Tùy chọn) Người dùng phải có thể xóa bạn bè (xóa `FriendRequest` tương ứng hoặc triển khai cơ chế "chặn - block" riêng biệt).

**4.4. Quản lý Cuộc trò chuyện (Conversation Management)**

*   **FR-CONV-01:** Người dùng có thể bắt đầu một cuộc trò chuyện một-một mới với một người bạn. Điều này ngầm tạo ra một `Conversation` (`isGroup: false`) và thêm cả hai người dùng làm `ConversationParticipant`.
*   **FR-CONV-02:** Người dùng phải có thể tạo các cuộc trò chuyện nhóm mới (`Conversation` - `isGroup: true`). Người tạo trở thành `OWNER`.
*   **FR-CONV-03:** Người tạo nhóm (`OWNER`) và quản trị viên (`ADMIN`) phải có thể thêm bạn bè/người dùng khác vào cuộc trò chuyện nhóm (tạo bản ghi `ConversationParticipant`).
*   **FR-CONV-04:** Chủ sở hữu/quản trị viên nhóm phải có thể xóa người tham gia khỏi nhóm (xóa bản ghi `ConversationParticipant`).
*   **FR-CONV-05:** Chủ sở hữu nhóm phải có thể thăng cấp thành viên lên trạng thái `ADMIN` và hạ cấp `ADMIN` xuống `MEMBER`.
*   **FR-CONV-06:** Chủ sở hữu/quản trị viên nhóm phải có thể thay đổi tên nhóm (`name`) và ảnh đại diện nhóm (`avatar`).
*   **FR-CONV-07:** Người dùng phải có thể xem danh sách tất cả các cuộc trò chuyện của họ (cả 1-1 và nhóm).
*   **FR-CONV-08:** Danh sách cuộc trò chuyện nên hiển thị tên/người tham gia cuộc trò chuyện, avatar, xem trước tin nhắn mới nhất và dấu thời gian (thông qua quan hệ `lastMessageId`).
*   **FR-CONV-09:** Người dùng phải có thể rời khỏi một cuộc trò chuyện nhóm (xóa bản ghi `ConversationParticipant` của họ).
*   **FR-CONV-10:** (Tùy chọn - Chuyển giao Quyền sở hữu) Triển khai logic để chuyển quyền sở hữu nhóm nếu chủ sở hữu rời đi hoặc bị xóa.

**4.5. Nhắn tin (Messaging)**

*   **FR-MSG-01:** Người dùng phải có thể gửi tin nhắn văn bản (`content`) trong một cuộc trò chuyện mà họ là người tham gia.
*   **FR-MSG-02:** Tin nhắn phải được gửi trong thời gian thực đến tất cả những người tham gia đang hoạt động trong cuộc trò chuyện thông qua `Socket.IO`.
*   **FR-MSG-03:** Người dùng phải có thể xem lịch sử tin nhắn trong một cuộc trò chuyện, được tải dần dần (phân trang/cuộn vô hạn - pagination/infinite scroll).
*   **FR-MSG-04:** Tin nhắn nên hiển thị tên/avatar người gửi (`sender`), nội dung (`content`), và dấu thời gian (`timestamp`).
*   **FR-MSG-05:** Triển khai thông báo đã đọc (`read receipts`). Đánh dấu tin nhắn là đã đọc (`isRead: true`) khi người tham gia xem chúng. Cập nhật `UI` tương ứng cho người gửi. *Lưu ý: `isRead` trên `Message` là đơn giản cho nhóm. Một model `MessageReadStatus` cho mỗi người dùng mỗi tin nhắn có thể tốt hơn cho độ chính xác trong nhóm, nhưng hiện tại tuân theo schema.*
*   **FR-MSG-06:** Người dùng phải có thể chỉnh sửa tin nhắn đã gửi của chính họ (`isEdited: true`, `editedAt`). Các thay đổi phải phản ánh trong thời gian thực cho những người tham gia khác.
*   **FR-MSG-07:** Người dùng phải có thể xóa tin nhắn đã gửi của chính họ.
    *   Triển khai xóa mềm (`soft delete`) (`isDeleted: true`, `deletedAt`) - nội dung tin nhắn có thể bị ẩn hoặc thay thế bằng "Tin nhắn đã bị xóa".
    *   Triển khai "Xóa cho tôi" (`MessageUserState` - `isDeletedForUser: true`) - tin nhắn chỉ bị ẩn đối với người dùng thực hiện hành động.
*   **FR-MSG-08:** Người dùng phải có thể trả lời các tin nhắn cụ thể (`replyToId`). `UI` nên hiển thị ngữ cảnh của tin nhắn được trả lời.
*   **FR-MSG-09:** Người dùng phải có thể "thích" (`like`) tin nhắn (`likeCount`). Số lượt thích nên cập nhật trong thời gian thực.
*   **FR-MSG-10:** Người dùng phải có thể gửi tệp đính kèm đa phương tiện (`media attachments`) (ví dụ: hình ảnh). Lưu trữ tệp (ví dụ: S3, Cloudinary) và lưu siêu dữ liệu (`MessageAttachment` - `url`, `fileType`, `fileSize`, `thumbnailUrl`).
*   **FR-MSG-11:** Người dùng phải có thể chuyển tiếp (`forward`) tin nhắn đến các cuộc trò chuyện khác (`isForwarded: true`, `originalMessageId`).
*   **FR-MSG-12:** Hiển thị chỉ báo đang gõ (`typing indicators`) trong thời gian thực khi người dùng đang gõ trong cuộc trò chuyện. (Yêu cầu sự kiện `Socket.IO`, không có trực tiếp trong schema).
*   **FR-MSG-13:** Cho biết trạng thái trực tuyến/ngoại tuyến (`online/offline status`) của người dùng (bạn bè). (Yêu cầu quản lý sự hiện diện - presence management thông qua `Socket.IO`, không có trực tiếp trong schema).

**4.6. Cập nhật Thời gian thực (Real-time Updates)**

*   **FR-RT-01:** Tin nhắn mới xuất hiện ngay lập tức mà không cần tải lại trang.
*   **FR-RT-02:** Chỉnh sửa, xóa và lượt thích tin nhắn cập nhật ngay lập tức.
*   **FR-RT-03:** Xem trước danh sách cuộc trò chuyện cập nhật ngay lập tức khi nhận được tin nhắn mới.
*   **FR-RT-04:** Thông báo lời mời kết bạn xuất hiện trong thời gian thực.
*   **FR-RT-05:** Chỉ báo đang gõ xuất hiện/biến mất trong thời gian thực.
*   **FR-RT-06:** Trạng thái trực tuyến/ngoại tuyến của người dùng cập nhật trong thời gian thực.
*   **FR-RT-07:** Thay đổi thành viên nhóm (thêm/xóa/thay đổi vai trò) được phản ánh trong thời gian thực cho những người tham gia.

**4.7. Thông báo (Notifications)**

*   **FR-NOTIF-01:** Cung cấp thông báo trong ứng dụng (`in-app notifications`) cho tin nhắn mới trong các cuộc trò chuyện mà người dùng hiện không xem.
*   **FR-NOTIF-02:** Cung cấp thông báo trong ứng dụng cho lời mời kết bạn mới.
*   **FR-NOTIF-03:** (Tùy chọn) Triển khai thông báo đẩy trình duyệt (`browser push notifications`) cho các thông báo nền.

**5. Yêu cầu Phi chức năng (Non-Functional Requirements)**

*   **NFR-PERF-01:** Việc gửi tin nhắn thời gian thực lý tưởng nên diễn ra trong vòng 500ms trong điều kiện mạng bình thường.
*   **NFR-PERF-02:** Thời gian phản hồi `API` để tìm nạp dữ liệu (ví dụ: lịch sử cuộc trò chuyện) phải dưới 1 giây đối với các yêu cầu thông thường.
*   **NFR-SCAL-01:** Kiến trúc backend phải được thiết kế để xử lý ít nhất 1.000 người dùng đồng thời (mục tiêu ban đầu, có thể mở rộng).
*   **NFR-SCAL-02:** Sử dụng các truy vấn database hiệu quả và lập chỉ mục (`indexing`) (`Prisma` hỗ trợ, nhưng cần xem lại các truy vấn được tạo). Cân nhắc sử dụng `connection pooling` cho `PostgreSQL`.
*   **NFR-SEC-01:** Tất cả giao tiếp giữa client và server (`HTTP` và `WebSocket`) phải sử dụng `HTTPS/WSS`.
*   **NFR-SEC-02:** Triển khai bảo vệ chống lại các lỗ hổng web phổ biến (`XSS`, `CSRF`, `SQL Injection` - `Prisma` giúp chống `SQLi`).
*   **NFR-SEC-03:** Làm sạch (sanitize) tất cả đầu vào của người dùng ở cả frontend và backend.
*   **NFR-SEC-04:** Xác thực việc tải lên tệp (loại - type, giới hạn kích thước - size limits).
*   **NFR-REL-01:** Ứng dụng nên hướng tới tính sẵn sàng cao (ví dụ: 99.5% uptime). Triển khai xử lý lỗi và ghi log (logging) phù hợp.
*   **NFR-MAINT-01:** Codebase phải tuân theo các tiêu chuẩn mã hóa nhất quán (ví dụ: ESLint, Prettier) và được ghi chú tốt (đặc biệt là `API` và logic phức tạp). `TypeScript` hỗ trợ khả năng bảo trì.
*   **NFR-MAINT-02:** Triển khai kiểm thử đơn vị (`unit tests`) và kiểm thử tích hợp (`integration tests`) cho logic backend quan trọng và các `API endpoints`.
*   **NFR-USE-01:** Giao diện người dùng (`UI`) phải trực quan, đáp ứng (responsive) trên các kích thước màn hình phổ biến (máy tính để bàn, máy tính bảng, di động) và cung cấp phản hồi rõ ràng cho các hành động của người dùng.

**7. Cân nhắc về Giao diện Người dùng (UI) / Trải nghiệm Người dùng (UX)**

*   **Bố cục (Layout):** Thường là bố cục nhiều khung:
    *   Thanh bên (Sidebar): Danh sách cuộc trò chuyện, danh bạ, truy cập cài đặt.
    *   Khung chính (Main Panel): Cửa sổ chat hiện tại hiển thị tin nhắn.
    *   (Tùy chọn) Khung bên phải (Right Panel): Chi tiết cuộc trò chuyện (người tham gia, phương tiện) cho nhóm hoặc chi tiết hồ sơ người dùng cho trò chuyện 1-1.
*   **Khả năng đáp ứng (Responsiveness):** Bố cục phải thích ứng mượt mà với các kích thước màn hình khác nhau (máy tính để bàn, máy tính bảng, di động).
*   **Phản hồi Thời gian thực:** Chỉ rõ trạng thái gửi, gửi tin nhắn, trạng thái đã đọc, chỉ báo đang gõ và sự hiện diện trực tuyến.
*   **Điều hướng (Navigation):** Điều hướng trực quan giữa các cuộc trò chuyện, danh bạ và cài đặt.
*   **Khả năng tiếp cận (Accessibility):** Tuân thủ các tiêu chuẩn cơ bản về khả năng tiếp cận web (`WCAG AA` nếu khả thi).

**8. Tech Stack (Ngăn xếp Công nghệ)**

*   **Backend:** `Node.js`, `TypeScript`
*   **Real-time:** `Socket.IO`
*   **Database:** `PostgreSQL`
*   **ORM:** `Prisma`
*   **Frontend:** `Next.js` (framework `React`), `TypeScript`
*   **Quản lý Trạng thái (FE - State Management):** `Zustand`
*   **Thư viện UI (FE - UI Library):** `Tailwind CSS`, `shadcn`
*   **Triển khai (Deployment):** `Docker`, `Vercel` (cho `Next.js`), `AWS`/`GCP`/`Azure` (cho backend/DB) - Sẽ xác định sau (TBD)

**9. Sự kiện Thời gian thực (Real-time Events - Socket.IO)**

Định nghĩa các sự kiện (`events`) chính cho giao tiếp client-server:

*   **Kết nối và Phòng (Connection & Rooms):** 
    *   `connection`, `disconnect`
    *   `conversation:join` (Client -> Server khi người dùng mở một cuộc trò chuyện)
    *   `conversation:leave` (Client -> Server khi người dùng rời khỏi xem cuộc trò chuyện)

*   **Xác thực:** 
    *   `authenticate` (Client gửi token khi kết nối)
    *   `unauthorized` (Server -> Client khi xác thực thất bại)

*   **Sự hiện diện (Presence):** 
    *   `user:online` (Server -> Client(s))
    *   `user:offline` (Server -> Client(s))
    *   `user:activity` (Client -> Server, cập nhật thời gian hoạt động cuối cùng)

*   **Nhắn tin (Messaging):**
    *   `message:send` (Client -> Server)
    *   `message:receive` (Server -> Client(s))
    *   `message:edit` (Client -> Server khi chỉnh sửa tin nhắn)
    *   `message:delete` (Client -> Server khi xóa tin nhắn cho bản thân)
    *   `message:unsend` (Client -> Server khi thu hồi tin nhắn)
    *   `message:update` (Server -> Client(s) cho edit/delete/like)
    *   `message:error` (Server -> Client khi có lỗi gửi/xử lý tin nhắn)

*   **Tệp đính kèm (Attachments):**
    *   `attachment:progress` (Server -> Client thông báo tiến độ tải lên)
    *   `attachment:complete` (Server -> Client khi tệp đã được xử lý xong)
    *   `attachment:error` (Server -> Client khi có lỗi xử lý tệp đính kèm)

*   **Chỉ báo đang gõ (Typing Indicators):**
    *   `typing:start` (Client -> Server)
    *   `typing:stop` (Client -> Server)
    *   `typing:update` (Server -> Client(s))

*   **Cập nhật Cuộc trò chuyện:** 
    *   `conversation:update` (Server -> Client(s) cho thay đổi thành viên, thay đổi tên/avatar)
    *   `conversation:new` (Server -> Client khi tạo cuộc trò chuyện mới)
    *   `conversation:seen` (Client -> Server khi người dùng xem một cuộc trò chuyện)

*   **Lời mời Kết bạn:** 
    *   `friend_request:new` (Server -> Client cho người nhận)
    *   `friend_request:update` (Server -> Client cho người gửi khi chấp nhận/từ chối)

*   **Thông báo Đã đọc:** 
    *   `message:read` (Client -> Server)
    *   `message:read:update` (Server -> Client(s))

*   **Thông báo (Notifications):**
    *   `notification:new` (Server -> Client khi có thông báo mới)
    *   `notification:clear` (Client -> Server khi người dùng đã đọc thông báo)
    *   `notification:count` (Server -> Client cập nhật số lượng thông báo chưa đọc)

*   **Lỗi và Trạng thái hệ thống:**
    *   `error` (Server -> Client thông báo lỗi chung)
    *   `reconnect` (Client -> Server khi kết nối lại sau khi bị ngắt)
    *   `system:maintenance` (Server -> Client thông báo bảo trì)

**10. API Endpoints (High-Level REST API)**

Đối với các hành động không yêu cầu cập nhật thời gian thực hoặc để tải dữ liệu ban đầu:

*   **Auth (Xác thực):**
    *   `POST /api/auth/register`
    *   `POST /api/auth/login`
    *   `POST /api/auth/refresh` (Làm mới token)
*   **Users (Người dùng):**
    *   `GET /api/users/me` (Lấy dữ liệu người dùng hiện tại)
    *   `PUT /api/users/update` (Cập nhật thông tin người dùng)
    *   `GET /api/users/phone/:phoneNumber` (Tìm người dùng qua số điện thoại)
    *   `PATCH /api/users/profile/picture` (Cập nhật ảnh đại diện)
    *   `PATCH /api/users/profile/password` (Thay đổi mật khẩu)
    *   `POST /api/users/profile/send-email-verify` (Gửi mã OTP xác minh email)
    *   `POST /api/users/profile/verify-otp` (Xác minh mã OTP)
    *   `PATCH /api/users/profile/reset-password` (Đặt lại mật khẩu)
    *   `DELETE /api/users/delete` (Xóa tài khoản)
*   **Friend Requests (Lời mời kết bạn):**
    *   `POST /api/users/friend/add` (Gửi lời mời kết bạn)
    *   `GET /api/users/friends/me` (Lấy danh sách bạn bè)
    *   `PATCH /api/users/friend/status` (Thay đổi trạng thái lời mời kết bạn)
    *   `GET /api/users/friend/requests` (Lấy lời mời kết bạn đã nhận)
    *   `DELETE /api/users/friend/delete/:requestId` (Xóa lời mời kết bạn)
*   **Conversations (Cuộc trò chuyện):**
    *   `GET /api/conversations` (Lấy cuộc trò chuyện của người dùng với xem trước)
    *   `POST /api/conversations/new` (Bắt đầu 1-1 hoặc tạo nhóm)
    *   `GET /api/conversations/me` (Lấy cuộc trò chuyện của người dùng)
    *   `GET /api/conversations/{conversationId}` (Lấy chi tiết cuộc trò chuyện cụ thể)
    *   `POST /api/conversations/group/update` (Cập nhật thông tin nhóm)
    *   `GET /api/conversations/{conversationId}/messages?limit=...&cursor=...` (Lịch sử tin nhắn phân trang)
    *   `POST /api/conversations/group/add-user` (Thêm người tham gia)
    *   `POST /api/conversations/group/remove-user` (Xóa người tham gia)
    *   `POST /api/conversations/group/change-role` (Thay đổi vai trò)
*   **Messages (Tin nhắn):**
    *   `POST /api/messages/:messageId/like` (Thích tin nhắn)
    *   `PUT /api/messages/delete/:messageId` (Xóa tin nhắn cho người gửi)
    *   `PUT /api/messages/unsend/:messageId` (Thu hồi tin nhắn - soft delete)
    *   `POST /api/messages/send` (Gửi tin nhắn mới) 
    *   `POST /api/messages/forward` (Chuyển tiếp tin nhắn)
    *   `POST /api/messages/upload-attachments` (Tải lên tệp đính kèm)
    *   `GET /api/messages/conversation/:conversationId` (Lấy tin nhắn của cuộc trò chuyện)

**11. Tiêu chí Phát hành (MVP - Minimum Viable Product)**

Bản phát hành đầu tiên nên bao gồm các tính năng cốt lõi sau:

*   Đăng ký người dùng (`email`/`password`) và đăng nhập.
*   Khả năng xem hồ sơ của chính mình (chưa cần chỉnh sửa cho MVP).
*   Khả năng tìm kiếm người dùng và gửi/chấp nhận/từ chối lời mời kết bạn (`friend requests`).
*   Khả năng xem danh sách bạn bè.
*   Khả năng bắt đầu cuộc trò chuyện 1-1 với bạn bè.
*   Gửi và nhận tin nhắn văn bản thời gian thực trong các cuộc trò chuyện 1-1.
*   Xem danh sách cuộc trò chuyện với bản xem trước cơ bản.
*   Xem lịch sử tin nhắn trong một cuộc trò chuyện.
*   Chức năng thời gian thực cơ bản (tin nhắn mới xuất hiện ngay lập tức).

**12. Cân nhắc trong Tương lai**

*   Mã hóa đầu cuối (`End-to-end encryption - E2EE`)
*   Cuộc gọi video và âm thanh (`WebRTC`)
*   Cập nhật trạng thái người dùng (trạng thái văn bản tùy chỉnh)
*   Thông báo đẩy (`Push notifications` - web push / mobile)
*   Chức năng tìm kiếm nâng cao (trong các cuộc trò chuyện)
*   Ghim tin nhắn
*   Bảng điều khiển quản trị (Admin dashboard) để kiểm duyệt/phân tích
*   Chức năng đặt lại mật khẩu
*   Tích hợp OAuth (Đăng nhập Google, Facebook)
*   Chặn người dùng
*   Thông báo đã đọc chi tiết hơn cho nhóm (trạng thái đã đọc theo từng người dùng)
*   Hỗ trợ ngoại tuyến / bộ nhớ đệm cục bộ (tính năng `PWA`)

---

PRD này cung cấp một nền tảng vững chắc. Hãy nhớ rằng đây là một tài liệu sống và nên được cập nhật khi dự án phát triển và các yêu cầu trở nên rõ ràng hơn trong quá trình phát triển. Chúc bạn may mắn với ChatApp của mình!