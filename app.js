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

const mockUsers = [
    { name: "Minh Quân", email: "quan@meethub.vn", bg: "bg-indigo-600" },
    { name: "Minh Khang", email: "khang@meethub.vn", bg: "bg-blue-600" },
    { name: "Hoàng Mạnh", email: "manh@meethub.vn", bg: "bg-amber-600" },
    { name: "Nguyễn Văn A", email: "vana@meethub.vn", bg: "bg-rose-600" },
    { name: "Trần Thị B", email: "thib@meethub.vn", bg: "bg-emerald-600" }
];

let meetingsData = [];
let currentFilter = "all";
let currentSearch = "";
let selectedMeetingId = null;

function normalizeMeeting(row) {
    let statusText = row.status || "Đang chờ";
    let statusKey = "pending";

    // Bug fix: use start_time/end_time from Supabase, fallback to mock's time field
    const startTime = row.start_time?.substring(0, 5) || "";
    const endTime = row.end_time?.substring(0, 5) || "";
    const computedTime = (startTime && endTime)
        ? `${startTime} - ${endTime}`
        : (row.time || "--:-- - --:--");

    const meetingDateStr = row.meeting_date || row.date || "";

    // Auto-update status if happening right now
    if (startTime && endTime && meetingDateStr) {
        const now = new Date();
        const todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, '0') + "-" + String(now.getDate()).padStart(2, '0');
        const todayDate = new Date(todayStr + "T00:00:00");
        const mDate = new Date(meetingDateStr + "T00:00:00");

        if (mDate < todayDate) {
            statusText = "Đã kết thúc";
        } else if (mDate.getTime() === todayDate.getTime()) {

            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const startParts = startTime.split(":");
            const endParts = endTime.split(":");

            if (startParts.length === 2 && endParts.length === 2) {
                const startMins = parseInt(startParts[0]) * 60 + parseInt(startParts[1]);
                const endMins = parseInt(endParts[0]) * 60 + parseInt(endParts[1]);

                if (currentMinutes >= startMins && currentMinutes <= endMins) {
                    statusText = "Đang diễn ra";
                } else if (currentMinutes > endMins) {
                    statusText = "Đã kết thúc";
                }
            }
        }
    }

    if (statusText === "Đang diễn ra" || row.statusKey === "ongoing") {
        statusKey = "ongoing";
    } else if (statusText === "Đã kết thúc" || row.statusKey === "ended") {
        statusKey = "ended";
    } else if (statusText === "Đã xác nhận" || row.statusKey === "confirmed") {
        statusKey = "confirmed";
    } else if (statusText === "Đang chờ" || row.statusKey === "pending") {
        statusKey = "pending";
    }

    // Bug fix: use rooms join from Supabase, fallback to mock's room field
    const roomName = row.rooms?.room_name || "";
    const roomLocation = row.rooms?.location || "";
    const computedRoom = roomName
        ? (roomLocation ? `${roomName} - ${roomLocation}` : roomName)
        : (row.room || "Phòng chưa xác định");

    // Bug fix: use users join from Supabase, fallback to mock's host field
    const hostName = row.users?.full_name || row.host || "Huỳnh Minh Quân";

    return {
        id: row.meeting_id ?? row.id,
        title: row.title || row.name || "Untitled",
        desc: row.description || row.desc || "",
        status: statusKey,
        statusText,
        date: formatDateVI(row.meeting_date || row.date),
        rawDate: row.meeting_date || row.date,
        time: computedTime,
        room: computedRoom,
        host: hostName,
        hostInit: hostName.split(" ").slice(-1)[0].slice(0, 2).toUpperCase(),
        tag: row.tag || "Nhân viên tạo",
        members: Array.isArray(row.members) ? row.members : []
    };
}

function getInitials(name) {
    return name.split(" ").slice(-1)[0].slice(0, 2).toUpperCase();
}

// Format ISO date string (YYYY-MM-DD) to Vietnamese: "Thứ Sáu, 10 tháng 7, 2026"
function formatDateVI(dateStr) {
    if (!dateStr) return "Hôm nay";
    // Already formatted Vietnamese string — return as-is
    if (typeof dateStr === "string" && dateStr.includes("tháng")) return dateStr;
    const dayNames = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const d = new Date(dateStr + "T00:00:00"); // force local timezone
    if (isNaN(d.getTime())) return dateStr;
    return `${dayNames[d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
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

    // Bug fix: auth guard — redirect to login if no session found
    if (!userData) {
        window.location.href = "index.html";
        return;
    }

    const name = userData.name || "Người dùng";
    const firstName = name.split(" ").slice(-1)[0];

    // Bug fix: dynamic greeting based on current hour
    const hour = new Date().getHours();
    let greetingText = "Chào buổi sáng";
    if (hour >= 12 && hour < 18) greetingText = "Chào buổi chiều";
    else if (hour >= 18) greetingText = "Chào buổi tối";

    const currentUserName = document.getElementById("currentUserName");
    const headerGreeting = document.getElementById("headerGreeting");
    const avatarBadge = document.getElementById("avatarBadge");

    if (currentUserName) currentUserName.textContent = name;
    if (headerGreeting) headerGreeting.textContent = firstName;
    if (avatarBadge) avatarBadge.textContent = userData.initials || getInitials(name);

    // Update greeting text node dynamically
    if (headerGreeting?.parentElement) {
        for (const node of headerGreeting.parentElement.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
                node.textContent = greetingText + ", ";
                break;
            }
        }
    }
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

function renderParticipantsCheckboxes(selectedNames = []) {
    const container = document.getElementById("form-participants");
    if (!container) return;
    container.innerHTML = "";
    mockUsers.forEach(user => {
        const checked = selectedNames.includes(user.name) ? "checked" : "";
        const id = "participant_" + user.email.replace(/[@.]/g, "_");
        container.innerHTML += `
            <label class="flex items-center gap-2 cursor-pointer p-1 hover:bg-gray-100 rounded">
                <input type="checkbox" value="${user.name}" id="${id}" class="rounded border-slate-300 participant-checkbox" ${checked}>
                <span class="text-xs text-gray-700">${user.name}</span>
            </label>
        `;
    });
}

function openModal(meetingToEdit = null) {
    const modal = document.getElementById("createModal");
    const form = document.getElementById("meetingForm");

    if (modal) modal.classList.remove("hidden");
    if (form) form.reset();

    document.getElementById("form-meeting-id").value = meetingToEdit ? meetingToEdit.id : "";
    document.getElementById("form-title").value = meetingToEdit ? meetingToEdit.title : "";
    document.getElementById("form-desc").value = meetingToEdit ? meetingToEdit.desc : "";

    const dateInput = document.getElementById("form-date");
    if (dateInput) dateInput.value = meetingToEdit ? meetingToEdit.rawDate : getTodayDateString();

    if (meetingToEdit) {
        const times = meetingToEdit.time.split(" - ");
        document.getElementById("input-start-time").value = times[0];
        document.getElementById("input-end-time").value = times[1];

        let roomVal = "1";
        if (meetingToEdit.room.includes("Phòng họp B")) roomVal = "2";
        else if (meetingToEdit.room.includes("Online")) roomVal = "3";
        document.getElementById("form-room").value = roomVal;

        document.getElementById("form-status").value = meetingToEdit.status;
        const selectedMembers = meetingToEdit.members.filter(m => m.role !== "Chủ trì").map(m => m.name);
        renderParticipantsCheckboxes(selectedMembers);
        const submitBtn = document.querySelector("#meetingForm button[type='submit']");
        if (submitBtn) submitBtn.textContent = "Cập nhật";
    } else {
        renderParticipantsCheckboxes();
        const submitBtn = document.querySelector("#meetingForm button[type='submit']");
        if (submitBtn) submitBtn.textContent = "Xác nhận tạo";
    }
}

function closeModal() {
    const modal = document.getElementById("createModal");
    const form = document.getElementById("meetingForm");

    if (modal) modal.classList.add("hidden");
    if (form) form.reset();
    const midInput = document.getElementById("form-meeting-id");
    if (midInput) midInput.value = "";
    const submitBtn = document.querySelector("#meetingForm button[type='submit']");
    if (submitBtn) submitBtn.textContent = "Xác nhận tạo";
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

function checkConflicts(date, startTime, endTime, roomId, meetingIdToIgnore = null) {
    const roomLabels = ["Phòng họp A - Tầng 12", "Phòng họp B - Tầng 5", "Họp Online (Zoom)"];
    const targetRoom = roomLabels[roomId - 1] || "Phòng họp A - Tầng 12";

    for (const meeting of meetingsData) {
        if (meetingIdToIgnore && meeting.id == meetingIdToIgnore) continue;

        if (meeting.rawDate === date && meeting.room === targetRoom) {
            const mTimes = meeting.time.split(" - ");
            if (mTimes.length === 2) {
                const mStart = mTimes[0];
                const mEnd = mTimes[1];
                if (startTime < mEnd && mStart < endTime) {
                    return `Phòng ${targetRoom} đã được đặt trong khoảng thời gian này.`;
                }
            }
        }
    }
    return null;
}

async function handleCreateMeeting(e) {
    e.preventDefault();

    const editMeetingId = document.getElementById("form-meeting-id")?.value;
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

    if (startTime >= endTime) {
        showToast("Giờ kết thúc phải sau giờ bắt đầu.", "error");
        return;
    }

    const conflictError = checkConflicts(date, startTime, endTime, roomId, editMeetingId);
    if (conflictError) {
        showToast(conflictError, "error");
        return;
    }

    const hostName = JSON.parse(localStorage.getItem("meethub-user") || "{}").name || "Người dùng";
    const selectedCheckboxes = document.querySelectorAll(".participant-checkbox:checked");
    const members = [
        { name: hostName, init: getInitials(hostName), bg: "bg-indigo-600", role: "Chủ trì", roleClass: "bg-green-50 text-green-600" }
    ];
    selectedCheckboxes.forEach(cb => {
        const uName = cb.value;
        const uMock = mockUsers.find(u => u.name === uName) || { bg: "bg-gray-600" };
        members.push({
            name: uName,
            init: getInitials(uName),
            bg: uMock.bg,
            role: "Chờ xác nhận",
            roleClass: "bg-amber-50 text-amber-600"
        });
    });

    let finalHostId = 1;
    if (supabaseClient) {
        try {
            const { data: uData } = await supabaseClient.from("users").select("id").ilike("full_name", `%${hostName}%`).limit(1);
            if (uData && uData.length > 0) {
                finalHostId = uData[0].id;
            } else if (hostName.toLowerCase().includes("khang")) {
                finalHostId = 2; // Fallback if exact match fails
            } else if (hostName.toLowerCase().includes("mạnh")) {
                finalHostId = 3;
            }
        } catch (e) { }
    }

    const payload = {
        title,
        description: desc,
        meeting_date: date,
        start_time: startTime,
        end_time: endTime,
        room_id: roomId,
        host_id: finalHostId,
        status: status === "pending" ? "Đang chờ" : "Đang diễn ra"
    };

    // Bug fix: offline fallback — if no Supabase, add meeting to local data
    if (!supabaseClient) {
        const roomLabels = ["Phòng họp A - Tầng 12", "Phòng họp B - Tầng 5", "Họp Online (Zoom)"];

        if (editMeetingId) {
            const idx = meetingsData.findIndex(m => m.id == editMeetingId);
            if (idx > -1) {
                const oldMeeting = meetingsData[idx];
                const updatedMeeting = normalizeMeeting({
                    id: oldMeeting.id,
                    title,
                    description: desc,
                    meeting_date: date,
                    start_time: startTime + ":00",
                    end_time: endTime + ":00",
                    room: roomLabels[roomId - 1] || "Phòng họp A - Tầng 12",
                    host: oldMeeting.host,
                    status: payload.status,
                    members: members
                });
                meetingsData[idx] = updatedMeeting;
                selectedMeetingId = updatedMeeting.id;
                showToast("Đã cập nhật cuộc họp.", "success");
            }
        } else {
            const newMeeting = normalizeMeeting({
                id: Date.now(),
                title,
                description: desc,
                meeting_date: date,
                start_time: startTime + ":00",
                end_time: endTime + ":00",
                room: roomLabels[roomId - 1] || "Phòng họp A - Tầng 12",
                host: hostName,
                status: payload.status,
                members: members
            });
            meetingsData.push(newMeeting);
            selectedMeetingId = newMeeting.id;
            showToast("Đã tạo cuộc họp.", "success");
        }

        updateStats();
        renderMeetings();
        renderDetail();
        closeModal();
        return;
    }

    try {
        const { error } = await supabaseClient.from("meetings").insert([payload]);
        if (error) throw error;

        showToast("Đã tạo cuộc họp mới thành công.", "success");
        closeModal();
        await loadMeetingsFromSupabase();
    } catch (error) {
        console.error("Insert meeting failed:", error);
        showToast("Đã xảy ra lỗi khi lưu cuộc họp. Vui lòng thử lại.", "error");
    }
}

function updateStats() {
    const countTotal = document.getElementById("count-total");
    const countOngoing = document.getElementById("count-ongoing");
    const countConfirmed = document.getElementById("count-confirmed");
    const countPending = document.getElementById("count-pending");
    const sidebarCount = document.getElementById("sidebar-count");
    const meetingCount = document.getElementById("meeting-count");

    if (countTotal) countTotal.textContent = String(meetingsData.length);
    if (countOngoing) countOngoing.textContent = String(meetingsData.filter(m => m.status === "ongoing").length);
    if (countConfirmed) countConfirmed.textContent = String(meetingsData.filter(m => m.status === "confirmed").length);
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
                : meeting.status === "ended"
                    ? "bg-gray-100 text-gray-500"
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
            : meeting.status === "ended"
                ? "bg-gray-100 text-gray-500"
                : "bg-blue-50 text-blue-600";

    if (detailStatus) {
        detailStatus.className = `text-xs font-semibold px-3 py-1 rounded-full flex items-center gap-1 ${badgeClass}`;
        detailStatus.innerHTML = meeting.status === "ongoing"
            ? '<span class="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span> ' + meeting.statusText
            : meeting.statusText;
        detailStatus.classList.remove("hidden");
    }

    const detailActions = document.getElementById("detail-actions");
    if (detailActions) {
        detailActions.innerHTML = "";
        const currentUser = JSON.parse(localStorage.getItem("meethub-user") || "{}").name || "Người dùng";

        const isHost = meeting.host === currentUser ||
            meeting.host.toLowerCase().includes(currentUser.toLowerCase()) ||
            currentUser.toLowerCase().includes(meeting.host.toLowerCase());

        if (isHost) {
            // Current user is host -> can Edit / Cancel
            detailActions.innerHTML = `
                <button onclick="editMeeting(${meeting.id})" class="text-xs bg-indigo-50 text-indigo-600 hover:bg-indigo-100 px-3 py-1.5 rounded-lg font-medium transition">Sửa</button>
                <button onclick="deleteMeeting(${meeting.id})" class="text-xs bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-1.5 rounded-lg font-medium transition">Hủy</button>
            `;
            detailActions.classList.remove("hidden");
        } else {
            // Cho phép bất kỳ ai không phải host đều thấy nút Đồng ý/Từ chối để dễ test
            detailActions.innerHTML = `
                <button onclick="updateParticipation(${meeting.id}, 'Xác nhận')" class="text-xs bg-emerald-50 text-emerald-600 hover:bg-emerald-100 px-3 py-1.5 rounded-lg font-medium transition">Đồng ý tham gia</button>
                <button onclick="updateParticipation(${meeting.id}, 'Từ chối')" class="text-xs bg-gray-50 text-gray-600 hover:bg-gray-100 px-3 py-1.5 rounded-lg font-medium transition">Từ chối</button>
            `;
            detailActions.classList.remove("hidden");
        }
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

window.editMeeting = function (id) {
    const meeting = meetingsData.find(m => m.id === id);
    if (meeting) openModal(meeting);
};

window.deleteMeeting = function (id) {
    if (confirm("Bạn có chắc chắn muốn hủy cuộc họp này không?")) {
        meetingsData = meetingsData.filter(m => m.id !== id);
        if (selectedMeetingId === id) selectedMeetingId = meetingsData.length ? meetingsData[0].id : null;
        updateStats();
        renderMeetings();
        renderDetail();
        showToast("Đã hủy cuộc họp thành công.", "success");
    }
};

window.updateParticipation = function (id, newRole) {
    const currentUser = JSON.parse(localStorage.getItem("meethub-user") || "{}").name || "Người dùng";
    const meeting = meetingsData.find(m => m.id === id);
    if (meeting) {
        let member = meeting.members.find(m => m.name === currentUser);
        if (!member) {
            member = {
                name: currentUser,
                init: getInitials(currentUser),
                bg: "bg-indigo-600",
                role: newRole
            };
            meeting.members.push(member);
        } else {
            member.role = newRole;
        }

        if (newRole === 'Xác nhận') member.roleClass = "bg-blue-50 text-blue-600";
        if (newRole === 'Từ chối') member.roleClass = "bg-rose-50 text-rose-600";

        renderDetail();
        showToast(`Bạn đã ${newRole === 'Xác nhận' ? 'đồng ý' : 'từ chối'} tham gia.`, "success");
    }
};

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
            if (!selectedMeetingId) return;
            const meeting = meetingsData.find(m => m.id === selectedMeetingId);
            if (!meeting) return;

            showToast("Đang tải xuống biên bản cuộc họp...", "info");

            let csvContent = "\uFEFF"; // BOM cho UTF-8 để Excel đọc không bị lỗi font tiếng Việt
            csvContent += "THÔNG TIN CUỘC HỌP\n";
            csvContent += `Tiêu đề:,${meeting.title}\n`;
            csvContent += `Mô tả:,${meeting.desc.replace(/\n/g, " ")}\n`;
            csvContent += `Trạng thái:,${meeting.statusText}\n`;
            csvContent += `Ngày họp:,${meeting.date}\n`;
            csvContent += `Thời gian:,${meeting.time}\n`;
            csvContent += `Phòng họp:,${meeting.room}\n`;
            csvContent += `Người chủ trì:,${meeting.host}\n\n`;

            csvContent += "DANH SÁCH THÀNH VIÊN\n";
            csvContent += "STT,Họ và tên,Vai trò / Trạng thái\n";

            const members = Array.isArray(meeting.members) ? meeting.members : [];
            members.forEach((m, index) => {
                csvContent += `${index + 1},${m.name},${m.role}\n`;
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `BienBanHop_${meeting.title.replace(/\s+/g, "_")}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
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

    // Update dynamic date
    const dateDisplay = document.getElementById("current-date-display");
    if (dateDisplay) {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' };
        // Capitalize first letter of weekday
        let dateString = new Intl.DateTimeFormat('vi-VN', options).format(now);
        dateString = dateString.charAt(0).toUpperCase() + dateString.slice(1);
        dateDisplay.textContent = dateString;
    }

    loadMeetingsFromSupabase();
}

function initLogin() {
    const form = document.getElementById("loginForm");
    const messageEl = document.getElementById("loginMessage");

    if (!form) return;

    form.addEventListener("submit", function (e) {
        e.preventDefault();

        const email = document.getElementById("email")?.value.trim();
        const password = document.getElementById("password")?.value.trim();

        if (!email || !password) {
            if (messageEl) {
                messageEl.textContent = "Vui lòng nhập đầy đủ email và mật khẩu.";
                messageEl.className = "mt-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 text-sm";
            }
            return;
        }

        // Lấy tên hiển thị từ phần email (trước @)
        const rawName = email.split("@")[0];
        const displayName = rawName
            .split(/[.\-_]/)
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ");

        const userData = {
            email,
            name: displayName,
            initials: displayName.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2)
        };

        localStorage.setItem("meethub-user", JSON.stringify(userData));

        if (messageEl) {
            messageEl.textContent = "Đăng nhập thành công! Đang chuyển hướng...";
            messageEl.className = "mt-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 text-sm";
        }

        setTimeout(() => {
            window.location.href = "test.html";
        }, 800);
    });
}

window.addEventListener("DOMContentLoaded", () => {
    const path = window.location.pathname.split("/").pop();

    if (path === "index.html" || path === "login.html" || path === "") {
        initLogin();
    } else if (path === "dashboard.html" || path === "test.html") {
        initDashboard();
    }
});
