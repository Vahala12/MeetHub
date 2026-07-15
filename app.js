const SUPABASE_URL = "https://rclbuniwxpmqibcfpnsy.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJjbGJ1bml3eHBtcWliY2ZwbnN5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxMTQxNzksImV4cCI6MjA5OTY5MDE3OX0.zCIWFxu9uSIgifw0WggpT4TaRFLXbovV1BQJOJXXr4A";

const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: false,
        autoRefreshToken: false
    }
});

const mockMeetings = [
    {
        id: 1,
        title: "Họp Ban Lãnh Đạo Q3/2026",
        description: "Đánh giá kết quả kinh doanh quý 3 và định hướng chiến lược kinh doanh dịch vụ số cho toàn ban bộ khu vực quý 4 năm 2026.",
        status: "Đang diễn ra",
        statusKey: "ongoing",
        date: "Thứ Sáu, 10 tháng 7, 2026",
        time: "09:00 - 11:00",
        room: "Phòng họp A - Tầng 12",
        host: "Huỳnh Minh Quân",
        members: [
            { name: "Minh Quân", init: "MQ", bg: "bg-indigo-600", role: "Chủ trì", roleClass: "bg-green-50 text-green-600" },
            { name: "Minh Khang", init: "MK", bg: "bg-blue-600", role: "Đã vào", roleClass: "bg-emerald-50 text-emerald-600" },
            { name: "Hoàng Mạnh", init: "HM", bg: "bg-amber-600", role: "Đang đợi", roleClass: "bg-amber-50 text-amber-600" }
        ]
    },
    {
        id: 2,
        title: "Sprint Planning - Team Product",
        description: "Lên kế hoạch các tính năng cốt lõi cho chu kỳ phát triển sản phẩm mới và phân chia công việc cho các kỹ sư phát triển.",
        status: "Đã xác nhận",
        statusKey: "confirmed",
        date: "Thứ Sáu, 10 tháng 7, 2026",
        time: "14:00 - 15:30",
        room: "Phòng họp B - Tầng 5",
        host: "Nguyễn Minh Khang",
        members: [
            { name: "Minh Khang", init: "MK", bg: "bg-blue-600", role: "Chủ trì", roleClass: "bg-green-50 text-green-600" },
            { name: "Hoàng Mạnh", init: "HM", bg: "bg-amber-600", role: "Xác nhận", roleClass: "bg-blue-50 text-blue-600" },
            { name: "Minh Quân", init: "MQ", bg: "bg-indigo-600", role: "Vắng mặt", roleClass: "bg-rose-50 text-rose-600" }
        ]
    }
];

let meetingsData = [];
let currentFilter = "all";
let currentSearch = "";
let selectedMeetingId = null;

function normalizeMeeting(row) {
    const statusText = row.status || "Đang chờ";
    let statusKey = "pending";

    if (statusText === "Đang diễn ra" || row.statusKey === "ongoing") {
        statusKey = "ongoing";
    } else if (statusText === "Đã xác nhận" || row.statusKey === "confirmed") {
        statusKey = "confirmed";
    } else if (statusText === "Đang chờ" || row.statusKey === "pending") {
        statusKey = "pending";
    }

    const startTime = row.start_time?.substring(0, 5) || "--:--";
    const endTime = row.end_time?.substring(0, 5) || "--:--";
    const roomName = row.rooms?.room_name || "";
    const roomLocation = row.rooms?.location || "";

    return {
        id: row.meeting_id ?? row.id,
        title: row.title || row.name || "Untitled",
        desc: row.description || row.desc || "",
        status: statusKey,
        statusText,
        date: row.meeting_date || row.date || "Hôm nay",
        time: `${startTime} - ${endTime}`,
        room: roomName && roomLocation ? `${roomName} - ${roomLocation}` : "Phòng chưa xác định",
        host: row.users?.full_name || "Huỳnh Minh Quân",
        hostInit: (row.users?.full_name || "Huỳnh Minh Quân").split(" ").slice(-1)[0].slice(0, 2).toUpperCase(),
        tag: row.tag || "Nhân viên tạo",
        members: Array.isArray(row.members) ? row.members : []
    };
}

function getInitials(name) {
    return name.split(" ").slice(-1)[0].slice(0, 2).toUpperCase();
}

function setLoadingState(isLoading = true) {
    const listEl = document.getElementById("meeting-list");
    if (!listEl) return;

    listEl.innerHTML = isLoading
        ? '<p class="text-xs text-gray-400 text-center py-4">Đang tải dữ liệu cuộc họp...</p>'
        : '';
}

function appendUserInfo() {
    const userData = JSON.parse(localStorage.getItem("meethub-user") || "null");
    if (!userData) {
        return;
    }

    const name = userData.name || "Huỳnh Minh Quân";
    const firstName = name.split(" ").slice(-1)[0];

    const currentUserName = document.getElementById("currentUserName");
    const headerGreeting = document.getElementById("headerGreeting");
    const avatarBadge = document.getElementById("avatarBadge");

    if (currentUserName) currentUserName.textContent = name;
    if (headerGreeting) headerGreeting.textContent = firstName;
    if (avatarBadge) avatarBadge.textContent = userData.initials || getInitials(name);
}

function getTodayDateString() {
    return new Date().toISOString().split("T")[0];
}

function showToast(message, tone = "info") {
    const toastContainer = document.getElementById("toast-container");
    if (!toastContainer) return;

    const toast = document.createElement("div");
    const toneMap = {
        info: "bg-slate-900 text-white",
        success: "bg-emerald-600 text-white",
        error: "bg-rose-600 text-white"
    };

    toast.className = `max-w-xs rounded-2xl px-4 py-3 text-xs font-semibold shadow-lg backdrop-blur-sm transition-all duration-300 translate-x-4 opacity-0 ${toneMap[tone] || toneMap.info}`;
    toast.textContent = message;

    toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.remove("translate-x-4", "opacity-0");
        toast.classList.add("translate-x-0", "opacity-100");
    });

    setTimeout(() => {
        toast.classList.add("translate-x-4", "opacity-0");
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function openModal() {
    const modal = document.getElementById("createModal");
    const dateInput = document.getElementById("form-date");

    if (modal) modal.classList.remove("hidden");
    if (dateInput) dateInput.value = getTodayDateString();
}

function closeModal() {
    const modal = document.getElementById("createModal");
    const form = document.getElementById("meetingForm");

    if (modal) modal.classList.add("hidden");
    if (form) form.reset();

    const dateInput = document.getElementById("form-date");
    if (dateInput) dateInput.value = getTodayDateString();
}

async function loadMeetingsFromSupabase() {
    if (!supabaseClient) {
        meetingsData = mockMeetings.map(normalizeMeeting);
        selectedMeetingId = meetingsData[0]?.id || null;
        updateStats();
        renderMeetings();
        renderDetail();
        return;
    }

    try {
        setLoadingState(true);
        const { data, error } = await supabaseClient
            .from("meetings")
            .select("*, rooms(room_name, location), users:users!host_id(full_name, role)")
            .order("meeting_id", { ascending: true });

        if (error) throw error;

        meetingsData = (data && data.length ? data : mockMeetings).map(normalizeMeeting);
        selectedMeetingId = meetingsData[0]?.id || null;
        updateStats();
        renderMeetings();
        renderDetail();
    } catch (error) {
        console.error("Supabase load failed:", error);
        meetingsData = mockMeetings.map(normalizeMeeting);
        selectedMeetingId = meetingsData[0]?.id || null;
        updateStats();
        renderMeetings();
        renderDetail();
    }
}

async function handleCreateMeeting(e) {
    e.preventDefault();

    const title = document.getElementById("form-title")?.value.trim();
    const desc = document.getElementById("form-desc")?.value.trim();
    const date = document.getElementById("form-date")?.value.trim();
    const startTime = document.getElementById("input-start-time")?.value.trim();
    const endTime = document.getElementById("input-end-time")?.value.trim();
    const roomId = parseInt(document.getElementById("form-room")?.value || "1", 10) || 1;
    const status = document.getElementById("form-status")?.value || "pending";

    if (!title || !desc || !date || !startTime || !endTime) {
        showToast("Vui lòng điền đầy đủ thông tin bắt buộc.", "error");
        return;
    }

    const payload = {
        title,
        description: desc,
        meeting_date: date,
        start_time: startTime,
        end_time: endTime,
        room_id: roomId,
        host_id: 1,
        status: status === "pending" ? "Đang chờ" : "Đang diễn ra"
    };

    try {
        if (!supabaseClient) {
            throw new Error("Supabase client không khả dụng.");
        }

        const { error } = await supabaseClient.from("meetings").insert([payload]);
        if (error) throw error;

        showToast("Đã tạo cuộc họp mới thành công.", "success");
        closeModal();
        await loadMeetingsFromSupabase();
    } catch (error) {
        console.error("Insert meeting failed:", error);
        showToast("Đã xảy ra lỗi khi lưu cuộc họp vào Supabase.", "error");
    }
}

function updateStats() {
    const countTotal = document.getElementById("count-total");
    const countOngoing = document.getElementById("count-ongoing");
    const countPending = document.getElementById("count-pending");
    const sidebarCount = document.getElementById("sidebar-count");
    const meetingCount = document.getElementById("meeting-count");

    if (countTotal) countTotal.textContent = String(meetingsData.length);
    if (countOngoing) countOngoing.textContent = String(meetingsData.filter(m => m.status === "ongoing").length);
    if (countPending) countPending.textContent = String(meetingsData.filter(m => m.status === "pending").length);
    if (sidebarCount) sidebarCount.textContent = String(meetingsData.length);
    if (meetingCount) meetingCount.textContent = `${meetingsData.length} cuộc`;
}

function renderMeetings() {
    const listEl = document.getElementById("meeting-list");
    if (!listEl) return;

    const filtered = meetingsData.filter((meeting) => {
        const matchTab = currentFilter === "all" || meeting.status === currentFilter;
        const matchSearch = meeting.title.toLowerCase().includes(currentSearch.toLowerCase());
        return matchTab && matchSearch;
    });

    const meetingCount = document.getElementById("meeting-count");
    const sidebarCount = document.getElementById("sidebar-count");

    if (meetingCount) meetingCount.textContent = `${filtered.length} cuộc`;
    if (sidebarCount) sidebarCount.textContent = String(filtered.length);

    listEl.innerHTML = "";

    if (!filtered.length) {
        listEl.innerHTML = '<p class="text-xs text-gray-400 text-center py-4">Không có cuộc họp nào phù hợp.</p>';
        return;
    }

    filtered.forEach((meeting) => {
        const active = selectedMeetingId === meeting.id;
        const card = document.createElement("div");
        card.className = active
            ? "p-3 bg-indigo-50 rounded-xl border-2 border-blue-500 space-y-2 cursor-pointer shadow-sm"
            : "p-3 bg-white hover:bg-gray-50 rounded-xl border border-gray-100 space-y-2 cursor-pointer transition group";

        const badgeClass = meeting.status === "ongoing"
            ? "bg-emerald-50 text-emerald-600"
            : meeting.status === "pending"
                ? "bg-amber-50 text-amber-600"
                : "bg-blue-50 text-blue-600";

        const dotHtml = meeting.status === "ongoing"
            ? '<span class="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>'
            : "";

        card.innerHTML = `
            <div class="flex items-start justify-between gap-3">
                <h4 class="font-bold text-gray-800 text-sm leading-tight group-hover:text-indigo-600 transition">${meeting.title}</h4>
                <span class="${badgeClass} text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1">${dotHtml}${meeting.statusText}</span>
            </div>
            <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-500">
                <span class="flex items-center gap-1"><i class="fa-regular fa-clock text-[10px]"></i> ${meeting.time}</span>
                <span class="flex items-center gap-1"><i class="fa-solid fa-door-open text-[10px]"></i> ${meeting.room.split(" - ")[0]}</span>
            </div>
            <div class="flex items-center justify-between pt-2 border-t border-gray-100">
                <div class="flex items-center space-x-2">
                    <div class="w-5 h-5 bg-indigo-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center">${meeting.hostInit}</div>
                    <span class="text-[11px] text-gray-600 font-medium">${meeting.host}</span>
                </div>
                <span class="bg-gray-100 text-gray-600 text-[10px] px-2 py-0.5 rounded-md font-medium">${meeting.tag}</span>
            </div>
        `;

        card.addEventListener("click", () => {
            selectedMeetingId = meeting.id;
            renderMeetings();
            renderDetail();
        });

        listEl.appendChild(card);
    });
}

function renderDetail() {
    const detailTitle = document.getElementById("detail-title");
    const detailDesc = document.getElementById("detail-desc");
    const detailStatus = document.getElementById("detail-status");
    const detailInfoGrid = document.getElementById("detail-info-grid");
    const detailMembersSection = document.getElementById("detail-members-section");
    const btnExcel = document.getElementById("btn-excel");
    const infoDate = document.getElementById("info-date");
    const infoTime = document.getElementById("info-time");
    const infoRoom = document.getElementById("info-room");
    const infoHost = document.getElementById("info-host");
    const membersContainer = document.getElementById("detail-members");

    const meeting = meetingsData.find((item) => item.id === selectedMeetingId);

    if (!meeting) {
        if (detailTitle) detailTitle.textContent = "Chọn cuộc họp";
        if (detailDesc) detailDesc.textContent = "Vui lòng chọn cuộc họp bên danh sách trái để quản lý thông tin chi tiết.";
        if (detailStatus) detailStatus.classList.add("hidden");
        if (btnExcel) btnExcel.classList.add("hidden");
        if (detailInfoGrid) detailInfoGrid.classList.add("hidden");
        if (detailMembersSection) detailMembersSection.classList.add("hidden");
        return;
    }

    if (detailTitle) detailTitle.textContent = meeting.title;
    if (detailDesc) detailDesc.textContent = meeting.desc;

    const badgeClass = meeting.status === "ongoing"
        ? "bg-emerald-50 text-emerald-600"
        : meeting.status === "pending"
            ? "bg-amber-50 text-amber-600"
            : "bg-blue-50 text-blue-600";

    if (detailStatus) {
        detailStatus.className = `text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1 ${badgeClass}`;
        detailStatus.innerHTML = meeting.status === "ongoing"
            ? '<span class="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span> ' + meeting.statusText
            : meeting.statusText;
        detailStatus.classList.remove("hidden");
    }

    if (btnExcel) btnExcel.classList.remove("hidden");
    if (detailInfoGrid) detailInfoGrid.classList.remove("hidden");
    if (detailMembersSection) detailMembersSection.classList.remove("hidden");

    if (infoDate) infoDate.textContent = meeting.date;
    if (infoTime) infoTime.textContent = meeting.time;
    if (infoRoom) infoRoom.textContent = meeting.room;
    if (infoHost) infoHost.textContent = meeting.host;

    if (membersContainer) {
        membersContainer.innerHTML = "";
        const members = Array.isArray(meeting.members) ? meeting.members : [];

        members.forEach((member) => {
            const block = document.createElement("div");
            block.className = "flex items-center justify-between p-2 border border-gray-100 rounded-xl bg-white";
            block.innerHTML = `
                <div class="flex items-center space-x-2">
                    <div class="w-7 h-7 ${member.bg || "bg-indigo-600"} text-white rounded-full flex items-center justify-center font-bold text-[10px]">${member.init || "NA"}</div>
                    <span class="text-xs font-medium text-gray-700 truncate max-w-[80px]">${member.name}</span>
                </div>
                <span class="text-[9px] ${member.roleClass || "bg-gray-100 text-gray-600"} px-1.5 py-0.5 rounded-sm font-semibold">${member.role || "Thành viên"}</span>
            `;
            membersContainer.appendChild(block);
        });
    }
}

function initDashboardEvents() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", (event) => {
            document.querySelectorAll(".tab-btn").forEach((tab) => {
                tab.className = "tab-btn text-gray-500 hover:bg-gray-100 text-[11px] px-3 py-1.5 rounded-full font-medium transition";
            });

            event.target.className = "tab-btn bg-indigo-600 text-white text-[11px] px-3 py-1.5 rounded-full font-medium shadow-sm transition";
            currentFilter = event.target.getAttribute("data-filter") || "all";
            renderMeetings();
        });
    });

    const searchInput = document.getElementById("search-input");
    if (searchInput) {
        searchInput.addEventListener("input", (event) => {
            currentSearch = (event.target.value || "").trim().toLowerCase();
            renderMeetings();
        });
    }

    const btnExcel = document.getElementById("btn-excel");
    if (btnExcel) {
        btnExcel.addEventListener("click", () => {
            showToast("Đang tải xuống biên bản cuộc họp dạng Excel...", "info");
        });
    }

    const openBtnSidebar = document.getElementById("openModalBtnSidebar");
    const openBtnHeader = document.getElementById("openModalBtnHeader");
    const closeBtn = document.getElementById("closeModalBtn");
    const cancelBtn = document.getElementById("cancelModalBtn");
    const form = document.getElementById("meetingForm");

    [openBtnSidebar, openBtnHeader].forEach((btn) => btn?.addEventListener("click", openModal));
    [closeBtn, cancelBtn].forEach((btn) => btn?.addEventListener("click", closeModal));
    form?.addEventListener("submit", handleCreateMeeting);
}

function initDashboard() {
    appendUserInfo();
    initDashboardEvents();
    loadMeetingsFromSupabase();
}

window.addEventListener("DOMContentLoaded", () => {
    const path = window.location.pathname.split("/").pop();

    if (path === "test.html" || path === "") {
        initDashboard();
    }
});
