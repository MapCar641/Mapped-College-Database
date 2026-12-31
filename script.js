// 1. Create a global variable to store the spreadsheet data
let allColleges = [];
let slideInterval; // Keeps track of the slideshow timer
let currentPhotos = []; // Stores the current college's photos
let currentPhotoIndex = 0; // Tracks which photo number we are on
// 1. Check screen width to dynamically set the perfect view for Phones vs Laptops
let screenWidth = window.innerWidth;
let startZoom = screenWidth <= 1150 ? 3 : 4.5; // Uses a half-zoom on phones so it isn't too tiny
let startCenter = screenWidth <= 1150 ? [39.5, -96.0] : [37.8, -96.0]; // Pushes the center slightly north on phones

// 2. Initialize the map and center it perfectly
let map = L.map('map', {
    zoomSnap: 0.5 // CRITICAL: This allows Leaflet to use decimal zoom levels like 3.5
}).setView(startCenter, startZoom);
// Create a transparent folder to hold our pins so we can easily erase them
let markerGroup = L.layerGroup().addTo(map);
let currentlyOpenCollege = null;
let currentFilteredColleges = [];

// --- CUSTOM ICON SYSTEM ---
// This function draws a beautiful map pin using SVG code so we can inject any color!
const createCustomIcon = (color) => {
    return L.divIcon({
        className: 'custom-svg-icon', 
        html: `<svg viewBox="0 0 24 24" width="30" height="40" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/></svg>`,
        iconSize: [30, 40],
        iconAnchor: [15, 40] // Anchors the very bottom point of the pin to the coordinates
    });
};

// Create our two specific colors
let defaultIcon = createCustomIcon('#6a8f6b'); // Earth Green
let selectedIcon = createCustomIcon('#5C4033'); // Rich Walnut Brown

// Favorites tier pin colors (saved in localStorage so custom colors persist)
const DEFAULT_TIER_COLORS = {
    reach: '#c04937',
    target: '#d4913b',
    safety: '#dfc17c'
};

function getSavedTierColors() {
    try {
        const saved = JSON.parse(localStorage.getItem('myFavoriteTierColors')) || {};
        return {
            reach: saved.reach || DEFAULT_TIER_COLORS.reach,
            target: saved.target || DEFAULT_TIER_COLORS.target,
            safety: saved.safety || DEFAULT_TIER_COLORS.safety
        };
    } catch {
        return { ...DEFAULT_TIER_COLORS };
    }
}

let tierColors = getSavedTierColors();
let reachIcon = createCustomIcon(tierColors.reach);
let targetIcon = createCustomIcon(tierColors.target);
let safetyIcon = createCustomIcon(tierColors.safety);

function isFavoritesOnlyMode() {
    const cb = document.getElementById('favorites-only-checkbox');
    return !!(cb && cb.checked);
}

function getFavoriteCategoryMap() {
    const favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    const mapByName = {};
    favorites.forEach(fav => {
        if (typeof fav === 'string') {
            mapByName[fav] = 'target';
        } else if (fav && fav.name) {
            mapByName[fav.name] = (fav.category || 'target').toLowerCase();
        }
    });
    return mapByName;
}

// This variable will track whichever marker is currently selected so we can turn it back to blue later
let activeMarker = null;

// 2. Add the OpenStreetMap tiles (the visual streets and state lines)
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);
// Tell PapaParse to read the CSV file
// Tell PapaParse to read the CSV file
Papa.parse("colleges.csv", {
    download: true,
    header: true, 
    skipEmptyLines: true,
    complete: function(results) {
        // Save the parsed data to our global variable
        allColleges = results.data;
        currentFilteredColleges = allColleges;
        
        // Build BOTH dropdown checklists and draw all pins initially
        buildStateDropdown();
        buildSettingDropdown();
        buildSizeDropdown();
        buildAidDropdown();
        buildAcceptanceDropdown();
        buildGenderDropdown(); // NEW
        buildTypeDropdown();   // NEW
        buildHBCUDropdown();
        buildAthleticDropdown();

        if (typeof importSharedFavoritesFromURL === 'function') {
            importSharedFavoritesFromURL();
        }

        drawPins(allColleges, true);

        const mapLoader = document.getElementById('map-loader');
        if (mapLoader) mapLoader.classList.add('hidden');
   },
    error: function(err) {
        console.error("CSV Load Error:", err);
        const mapLoader = document.getElementById('map-loader');
        if (mapLoader) mapLoader.classList.add('hidden');
        showToast("Could not load colleges.csv. Check the filename and path.");
    }
});

function buildAthleticDropdown() {
    let dropdownContent = document.getElementById('athletic-dropdown-content');
    if (!dropdownContent) return;
    let options = ["Division I", "Division II", "Division III", "NAIA"];

    dropdownContent.innerHTML = ""; // Clear content
    
    // Add checkboxes
    for (let i = 0; i < options.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="athletic-checkbox" value="${options[i]}"> ${options[i]}
            </label>
        `;
    }

    // Add listener to the reset button
    document.getElementById('reset-athletic').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.athletic-checkbox');
        for(let i = 0; i < checkboxes.length; i++) checkboxes[i].checked = false; 
        applyFilters(); 
    });

    // Add listeners to checkboxes
    let checkboxes = document.querySelectorAll('.athletic-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', applyFilters);
    }
}

// Function to build the HBCU dropdown menu
function buildHBCUDropdown() {
    let dropdownContent = document.getElementById('hbcu-dropdown-content');
    if (!dropdownContent) return;
    let options = ["Yes", "No"]; // The exact values from your CSV column

    dropdownContent.innerHTML = ""; // Clear out any placeholder text
    
    for (let i = 0; i < options.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="hbcu-checkbox" value="${options[i]}"> ${options[i]}
            </label>
        `;
    }

    // Add a listener to the Reset button we built in the HTML
    document.getElementById('reset-hbcu').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.hbcu-checkbox');
        for(let i = 0; i < checkboxes.length; i++) checkboxes[i].checked = false; 
        applyFilters(); 
    });

    // Add listeners to the actual checkboxes
    let checkboxes = document.querySelectorAll('.hbcu-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', applyFilters);
    }
}


// Function to build the Gender dropdown menu
function buildGenderDropdown() {
    let dropdownContent = document.getElementById('gender-dropdown-content');
    if (!dropdownContent) return;
    let options = ["All Women", "All Men", "Coeducational"];

    // Just clear the box, don't generate a reset button!
    dropdownContent.innerHTML = ""; 
    
    for (let i = 0; i < options.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="gender-checkbox" value="${options[i]}"> ${options[i]}
            </label>
        `;
    }

    // The listener stays exactly the same, but now it connects to the HTML button!
    document.getElementById('reset-gender').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.gender-checkbox');
        for(let i = 0; i < checkboxes.length; i++) checkboxes[i].checked = false; 
        applyFilters(); 
    });

    let checkboxes = document.querySelectorAll('.gender-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', applyFilters);
    }
}

// Function to build the Public/Private dropdown menu
function buildTypeDropdown() {
    let dropdownContent = document.getElementById('type-dropdown-content');
    let options = ["Public", "Private"];

    dropdownContent.innerHTML = `<label id="reset-type"><span>↩</span> Reset</label>`;
    
    for (let i = 0; i < options.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="type-checkbox" value="${options[i]}"> ${options[i]}
            </label>
        `;
    }

    document.getElementById('reset-type').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.type-checkbox');
        for(let i = 0; i < checkboxes.length; i++) checkboxes[i].checked = false; 
        applyFilters(); 
    });

    let checkboxes = document.querySelectorAll('.type-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', applyFilters);
    }
}

// Function to build the Acceptance Rate dual-slider
function buildAcceptanceDropdown() {
    let dropdownContent = document.getElementById('acceptance-dropdown-content');

    dropdownContent.innerHTML = `
        <label id="reset-acceptance">
            <span>↩</span> Reset
        </label>
        <div class="slider-container">
            <div class="slider-wrapper">
                <span class="static-label">1%</span>
                <div class="slider-track-container">
                    <div class="slider-track"></div>
                    <div class="slider-fill" id="slider-fill"></div>
                    
                    <input type="range" min="1" max="100" value="1" class="dual-slider" id="slider-1">
                    <input type="range" min="1" max="100" value="100" class="dual-slider" id="slider-2">
                    
                    <div class="tooltip" id="tooltip-1">1%</div>
                    <div class="tooltip" id="tooltip-2">100%</div>
                </div>
                <span class="static-label">100%</span>
            </div>
        </div>
    `;

    let slider1 = document.getElementById('slider-1');
    let slider2 = document.getElementById('slider-2');
    let tooltip1 = document.getElementById('tooltip-1');
    let tooltip2 = document.getElementById('tooltip-2');
    let fill = document.getElementById('slider-fill');

    let minGap = 1;

    function updateUI(event) {
        let val1 = parseInt(slider1.value);
        let val2 = parseInt(slider2.value);

        if (event && event.target.id === 'slider-1') {
            if (val1 > val2 - minGap) {
                val1 = val2 - minGap;
                slider1.value = val1;
            }
        } else if (event && event.target.id === 'slider-2') {
            if (val2 < val1 + minGap) {
                val2 = val1 + minGap;
                slider2.value = val2;
            }
        } else {
            if (val1 > val2) {
                let temp = val1; val1 = val2; val2 = temp;
            }
        }

        let percent1 = ((val1 - 1) / 99) * 100;
        let percent2 = ((val2 - 1) / 99) * 100;

        // PURE MATH: Calculates the exact pixel center of a 16px wide circle!
        let exactLeft1 = `calc(${percent1}% + ${8 - (percent1 * 0.16)}px)`;
        let exactLeft2 = `calc(${percent2}% + ${8 - (percent2 * 0.16)}px)`;
        let exactWidth = `calc(${percent2 - percent1}% - ${(percent2 - percent1) * 0.16}px)`;

        // Apply the exact math to the green line
        fill.style.left = exactLeft1;
        fill.style.width = exactWidth;

        // Update tooltip text
        tooltip1.innerText = val1 + "%";
        tooltip2.innerText = val2 + "%";

        // Apply the exact math to the floating tooltips
        tooltip1.style.left = exactLeft1;
        tooltip2.style.left = exactLeft2;
    }

// Update the visual lines AND the map markers instantly while dragging
    slider1.addEventListener('input', function(event) {
        updateUI(event);
        applyFilters();
    });
    
    slider2.addEventListener('input', function(event) {
        updateUI(event);
        applyFilters();
    });

    document.getElementById('reset-acceptance').addEventListener('click', function() {
        slider1.value = 1;
        slider2.value = 100;
        updateUI();
        applyFilters(); 
    });

    updateUI(); 
}

// Function to build the Campus Setting dropdown menu dynamically
function buildSettingDropdown() {
    let dropdownContent = document.getElementById('setting-dropdown-content');

    // 1. Find all unique settings from the 'Location' column
    let settings = [];
    for (let i = 0; i < allColleges.length; i++) {
        let loc = allColleges[i].Location; 
        if (loc && !settings.includes(loc)) {
            settings.push(loc);
        }
    }
    settings.sort();

    // 2. Add the Reset button first
    dropdownContent.innerHTML = `
        <label id="reset-settings">
            <span style="margin-right: 6px; font-size: 16px; font-weight: bold;">↩</span> Reset
        </label>
    `;

    // 3. Create a checkbox for every setting we found
    for (let i = 0; i < settings.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="setting-checkbox" value="${settings[i]}"> ${settings[i]}
            </label>
        `;
    }

    // 4. Add a Listener for the Reset Button
    document.getElementById('reset-settings').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.setting-checkbox');
        for(let i = 0; i < checkboxes.length; i++) {
            checkboxes[i].checked = false; 
        }
        applyFilters(); // Re-run the filters to update the map
    });

    // 5. Add Listeners for all the Checkboxes
    let checkboxes = document.querySelectorAll('.setting-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', function() {
            applyFilters();
        });
    }
}

// Function to build the Campus Size dropdown menu
function buildSizeDropdown() {
    let dropdownContent = document.getElementById('size-dropdown-content');

    // The exact options you requested
    let sizes = ["Small <5,000", "Medium 5,000-14,999", "Large >15,000"];

    // Add the Reset button first
    dropdownContent.innerHTML = `
        <label id="reset-sizes">
            <span>↩</span> Reset
        </label>
    `;

    // Create a checkbox for every size option
    for (let i = 0; i < sizes.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="size-checkbox" value="${sizes[i]}"> ${sizes[i]}
            </label>
        `;
    }

    // Add a Listener for the Reset Button
    document.getElementById('reset-sizes').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.size-checkbox');
        for(let i = 0; i < checkboxes.length; i++) {
            checkboxes[i].checked = false; 
        }
        applyFilters(); // Re-run the filters to update the map
    });

    // Add Listeners for all the Checkboxes
    let checkboxes = document.querySelectorAll('.size-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', function() {
            applyFilters();
        });
    }
}

// 4. Listen for clicks on the search button (Upgraded for partial matches)
document.getElementById('search-btn').addEventListener('click', function() {
    
    // Grab whatever the user typed and make it lowercase
    let searchTerm = document.getElementById('college-search').value.toLowerCase();

   // Loop through all the saved colleges to find a match
    for (let i = 0; i < allColleges.length; i++) {
        let college = allColleges[i];
        
        // Prepare search terms for comparison
        let nameMatch = college.Name ? college.Name.toLowerCase().includes(searchTerm) : false;
        let nicknameMatch = college.Nickname ? college.Nickname.toLowerCase().includes(searchTerm) : false;

        // Check if the search term matches EITHER the full name OR the nickname
        if (nameMatch || nicknameMatch) {
            
            // We found a match! Fly the map to those coordinates
            map.flyTo([college.Latitude, college.Longitude], 15);
            
            // Open the side panel!
            openPanel(college);
            
            return; // Stop searching once we find the first match
        }
    }

    // If the loop finishes and no match is found, warn the user
    showToast("College not found. Try checking your spelling.");
});

// 6. Listen for clicks on the Search Reset button (✖)
document.getElementById('reset-search-btn').addEventListener('click', function() {
    // Clear the text out of the search box
    document.getElementById('college-search').value = '';
    
    // Zoom the map back out to view the whole US
    map.flyTo(startCenter, startZoom);
    
    // Close the side panel
    document.getElementById('side-panel').classList.remove('open');
    
    // Turn the active marker back to blue
    if (activeMarker) {
        activeMarker.setIcon(activeMarker._baseIcon || defaultIcon);
        activeMarker = null;
    }
});

// 5. Listen for the 'Enter' key inside the search box
document.getElementById('college-search').addEventListener('keypress', function(event) {
    // Check if the specific key pressed was the Enter key
    if (event.key === 'Enter') {
        // Prevent the default page reload that sometimes happens with Enter keys
        event.preventDefault();
        // Programmatically "click" the search button
        document.getElementById('search-btn').click();
    }
});

// Function to build the Need Based Aid dropdown menu
function buildAidDropdown() {
    let dropdownContent = document.getElementById('aid-dropdown-content');

    // The exact options you requested
    let aidOptions = [
        "100% Meet Without Loans", 
        "100% Meet With Loans", 
        "100% Meet Without Loans Under Certain Income"
    ];

    // Add the Reset button first
    dropdownContent.innerHTML = `
        <label id="reset-aid">
            <span>↩</span> Reset
        </label>
    `;

    // Create a checkbox for every aid option
    for (let i = 0; i < aidOptions.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="aid-checkbox" value="${aidOptions[i]}"> ${aidOptions[i]}
            </label>
        `;
    }

    // Add a Listener for the Reset Button
    document.getElementById('reset-aid').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.aid-checkbox');
        for(let i = 0; i < checkboxes.length; i++) {
            checkboxes[i].checked = false; 
        }
        applyFilters(); 
    });

    // Add Listeners for all the Checkboxes
    let checkboxes = document.querySelectorAll('.aid-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', function() {
            applyFilters();
        });
    }
}

// Function to populate and slide out the side panel
function openPanel(college) {
    currentlyOpenCollege = college; 
    saveToHistory(college);

    // Check if the favorites panel is currently open before we close it
    if (document.getElementById('favorites-panel').classList.contains('open')) {
        window.returnToFavorites = true; 
    } else {
        window.returnToFavorites = false;
    }
    
    // Safely close favorites panel so they don't overlap
    document.getElementById('favorites-panel').classList.remove('open');
    
    // 1. Populate Title and Location
    let titleEl = document.getElementById('panel-title');
    titleEl.innerText = college.Name;
    titleEl.setAttribute('data-url', college['Home Page'] || '');
    titleEl.onclick = function() {
        let url = this.getAttribute('data-url');
        if (url) window.open(url, '_blank'); 
        else showToast("No website available for this college.");
    };
    
    let city = college['City'] || 'Unknown City';
    let state = college['State'] || 'Unknown State';
    document.getElementById('panel-location').innerText = `${city}, ${state}`;
    const distanceEl = document.getElementById('panel-distance');
    if (distanceEl) {
        const distText = getDistanceText(college);
        distanceEl.innerText = distText;
        distanceEl.classList.toggle('has-distance', Boolean(distText));
    }

    const travelEl = document.getElementById('panel-travel-times');
    if (travelEl) {
        renderTravelTimesInto(travelEl, college, true);
    }

    // 2. Build Rankings Strip (ignores extra spaces & capitalization in CSV headers)
    const normalizedCollege = {};
    Object.keys(college).forEach(k => {
        normalizedCollege[k.trim().toLowerCase()] = college[k];
    });

    const rankingSources = [
        { keys: ['us news ranking', 'u.s. news ranking', 'us news'], label: 'US News' },
        { keys: ['wall street journal ranking', 'wsj ranking', 'wall street journal'], label: 'WSJ' },
        { keys: ['linkedin ranking', 'linkedin'], label: 'LinkedIn' },
        { keys: ['niche ranking', 'niche'], label: 'Niche' }
    ];

    const activeRankings = rankingSources
        .map(src => {
            const matchedKey = src.keys.find(k =>
                normalizedCollege[k] !== undefined &&
                normalizedCollege[k] !== null &&
                normalizedCollege[k].toString().trim() !== ''
            );
            let val = matchedKey ? normalizedCollege[matchedKey].toString().trim() : '';
            if (val && /^\d+$/.test(val)) val = `#${val}`; // Formats plain numbers as #12
            return { label: src.label, value: val };
        })
        .filter(item => item.value !== '');

    const rankingsHTML = activeRankings.length > 0
        ? `
            <div class="panel-rankings-bar">
                ${activeRankings.map(item => `
                    <div class="ranking-item">
                        <span class="ranking-org">${item.label}</span>
                        <span class="ranking-val">${item.value}</span>
                    </div>
                `).join('')}
            </div>
        `
        : '';

    // 3. Populate Info & Inject Buttons
    document.getElementById('panel-info').innerHTML = `
        ${rankingsHTML}
        <div class="stat-circles-wrapper">
            <div class="stat-circles-row">
                <div class="stat-circle">
                    <span class="stat-circle-label">Acceptance Rate</span>
                    <span class="stat-circle-value">${college['Acceptance Rate'] || 'N/A'}</span>
                </div>
                <div class="stat-circle">
                    <span class="stat-circle-label">Tuition</span>
                    <span class="stat-circle-value">${college['Tuition'] || 'N/A'}</span>
                </div>
            </div>
            <div class="stat-circles-row">
                <div class="stat-circle">
                    <span class="stat-circle-label">Institution</span>
                    <span class="stat-circle-value">${college['Public or Private'] || 'N/A'}</span>
                </div>
            </div>
        </div>

        <div class="panel-details-list">
            <b>Total Undergrad Size:</b> ${college['Total Undergrade Size'] || 'N/A'}<br>
            <b>Freshmen Class Size:</b> ${college['Freshmen Class Size'] || 'N/A'}<br>
            <b>Location:</b> ${college['Location'] || 'N/A'}<br>
            <b>Athletic Division:</b> ${college['Division Description'] || 'N/A'}<br>
            <b>Gender:</b> ${college['Gender'] || 'N/A'}<br>
            <b>PWI:</b> ${college['PWI'] || 'N/A'}<br>
            <b>HBCU:</b> ${college['HBCU'] || 'N/A'}
        </div>
        
        <button id="open-report-btn" class="panel-btn panel-btn-secondary">
            Report an Issue
        </button>

        <button id="add-to-compare-btn" class="panel-btn panel-btn-primary">
            Compare This College
        </button>
    `;
    
    // Connect the Compare Button
    document.getElementById('add-to-compare-btn').onclick = function() {
        addToCompare(college);
    };

    // Connect the Report Button
    document.getElementById('open-report-btn').onclick = function() {
        let reportModal = document.getElementById('report-modal');
        let displayCollegeName = document.getElementById('report-college-name');
        let hiddenCollegeInput = document.getElementById('hidden-college-name');
        if (reportModal) {
            displayCollegeName.innerText = "For: " + college.Name;
            hiddenCollegeInput.value = college.Name;
            reportModal.style.display = 'flex';
        }
    };

   // 3. Slideshow Logic Update (INFINITE SEAMLESS TRACK)
    currentPhotos = [];
    if (college['Photo 1']) { currentPhotos.push(college['Photo 1']); }
    if (college['Photo 2']) { currentPhotos.push(college['Photo 2']); }
    if (college['Photo 3']) { currentPhotos.push(college['Photo 3']); }

    if (currentPhotos.length === 0) {
        currentPhotos = ["https://via.placeholder.com/600x250?text=No+Photo+Available"];
    }

    // Build the infinite edge-to-edge photo track!
    let track = document.getElementById('photo-track');
    if (track) {
        track.innerHTML = ''; 
        track.style.transition = 'none'; 
        
        if (currentPhotos.length <= 1) {
            // If only 1 photo, no swipe needed
            track.style.transform = `translateX(0)`;
            track.innerHTML = `<img src="${currentPhotos[0]}" class="track-image">`;
            currentPhotoIndex = 0;
        } else {
            currentPhotoIndex = 1; // The actual first photo is now pushed to index 1!
            track.style.transform = `translateX(-100%)`;

            let lastPhoto = currentPhotos[currentPhotos.length - 1];
            let firstPhoto = currentPhotos[0];

            // 1. Secret Clone of Last Photo
            track.innerHTML += `<img src="${lastPhoto}" class="track-image">`;
            
            // 2. Real Photos
            currentPhotos.forEach(photoUrl => {
                track.innerHTML += `<img src="${photoUrl}" class="track-image">`;
            });
            
            // 3. Secret Clone of First Photo
            track.innerHTML += `<img src="${firstPhoto}" class="track-image">`;
        }
    }
    
    resetSlideshowTimer();
    // 4. THE FIX: Slide open the panel!
    document.getElementById('side-panel').classList.add('open');
    
    // --- MARKER COLOR LOGIC ---
    if (activeMarker) { activeMarker.setIcon(activeMarker._baseIcon || defaultIcon); }
    activeMarker = college.marker;
    if (activeMarker && markerGroup.hasLayer(activeMarker)) {
        activeMarker.setIcon(selectedIcon);
    }
    checkFavoriteStatus();
}

// Function to reset the 10-second timer so it doesn't overlap with manual clicks
function resetSlideshowTimer() {
    clearInterval(slideInterval);
    // THE FIX: Use the new track engine (nextPhotoIndex) instead of the old broken nextSlide function
    if (typeof nextPhotoIndex === 'function') {
        slideInterval = setInterval(nextPhotoIndex, 10000); 
    }
}

// Listen for clicks on the Left Arrow
let prevArrow = document.getElementById('prev-arrow');
if (prevArrow) {
    prevArrow.onclick = function() {
        if (typeof prevPhotoIndex === 'function') prevPhotoIndex();
    };
}

// Listen for clicks on the Right Arrow
let nextArrow = document.getElementById('next-arrow');
if (nextArrow) {
    nextArrow.onclick = function() {
        if (typeof nextPhotoIndex === 'function') nextPhotoIndex();
    };
}

// Listen for clicks on the Close Button (✖)
let closePanelBtn = document.getElementById('close-panel');
if (closePanelBtn) {
    closePanelBtn.onclick = function() {
        document.getElementById('side-panel').classList.remove('open');
        clearInterval(slideInterval); 
        
        // Turn the active marker back to blue when the panel closes
        if (activeMarker) {
            activeMarker.setIcon(activeMarker._baseIcon || defaultIcon);
            activeMarker = null; 
        }

        // --- NEW: REOPEN FAVORITES ---
        if (window.returnToFavorites) {
            document.getElementById('favorites-panel').classList.add('open');
            window.returnToFavorites = false; 
        }
    };
}

// --- NEW FILTER LOGIC ---

// Function to draw pins based on a specific list of colleges
function drawPins(collegesToDraw, animate = false) {
    markerGroup.clearLayers();

    let openCollegeName = document.getElementById('panel-title').innerText;
    let isPanelOpen = document.getElementById('side-panel').classList.contains('open');
    let favOnly = isFavoritesOnlyMode();
    let favMap = getFavoriteCategoryMap();

    let listToRender = collegesToDraw.filter(college => {
        if (!college || !college.Latitude || !college.Longitude) return false;
        if (favOnly && !favMap[college.Name]) return false;
        return true;
    });

    // Sort West-to-East (lowest longitude to highest) for a left-to-right drop cascade
    if (animate) {
        listToRender.sort((a, b) => parseFloat(a.Longitude) - parseFloat(b.Longitude));
    }

    const totalWaveMs = Math.min(950, Math.max(300, listToRender.length * 6));
    const maxIndex = Math.max(1, listToRender.length - 1);

    for (let i = 0; i < listToRender.length; i++) {
        let college = listToRender[i];
        let tier = favMap[college.Name];

        let baseIcon = defaultIcon;
        if (tier === 'reach') baseIcon = reachIcon;
        else if (tier === 'target') baseIcon = targetIcon;
        else if (tier === 'safety') baseIcon = safetyIcon;

        let iconToUse = (isPanelOpen && college.Name === openCollegeName) ? selectedIcon : baseIcon;
        let marker = L.marker([college.Latitude, college.Longitude], { icon: iconToUse });
        marker._baseIcon = baseIcon;
        marker._tier = tier || null;

        // Green college name label that appears automatically when zoomed in
        marker.bindTooltip(college.Name, {
            permanent: true,
            direction: 'top',
            offset: [0, -36],
            className: 'map-pin-tooltip'
        });

        college.marker = marker;

        if (isPanelOpen && college.Name === openCollegeName) {
            activeMarker = marker;
        }

        marker.on('click', function() {
            openPanel(college);
        });

        markerGroup.addLayer(marker);

        if (animate) {
            const el = marker.getElement();
            if (el) {
                const delayMs = Math.round((i / maxIndex) * totalWaveMs);
                el.style.setProperty('--pin-delay', `${delayMs}ms`);
                el.classList.add('pin-drop-in');

                // Clean up after landing so clicking or recoloring a pin doesn't replay the drop
                setTimeout(() => {
                    el.classList.remove('pin-drop-in');
                    el.style.removeProperty('--pin-delay');
                }, delayMs + 500);
            }
        }
    }
}

// Function to build the dropdown menu dynamically
function buildStateDropdown() {
    let dropdownContent = document.getElementById('state-dropdown-content');

    // 1. Find all unique states from the spreadsheet
    let states = [];
    for (let i = 0; i < allColleges.length; i++) {
        let state = allColleges[i].State; // Grabs data from your 'State' column
        if (state && !states.includes(state)) {
            states.push(state);
        }
    }

    // 2. Sort states alphabetically
    states.sort();

    // 3. Add the Reset button first (using the return symbol ↩)
    dropdownContent.innerHTML = `
        <label id="reset-states">
            <span style="font-size: 16px; font-weight: bold;">↩</span> Reset
        </label>
    `;

    // 4. Create a checkbox for every state we found
    for (let i = 0; i < states.length; i++) {
        dropdownContent.innerHTML += `
            <label>
                <input type="checkbox" class="state-checkbox" value="${states[i]}"> ${states[i]}
            </label>
        `;
    }

    // 5. Add a Listener for the Reset Button
    document.getElementById('reset-states').addEventListener('click', function() {
        let checkboxes = document.querySelectorAll('.state-checkbox');
        for(let i = 0; i < checkboxes.length; i++) {
            checkboxes[i].checked = false; // Uncheck all boxes
        }
        applyFilters(); // Redraw all pins
    });

    // 6. Add Listeners for all the Checkboxes
    let checkboxes = document.querySelectorAll('.state-checkbox');
    for(let i = 0; i < checkboxes.length; i++) {
        checkboxes[i].addEventListener('change', function() {
            applyFilters();
        });
    }
}

// Function to check ALL filter categories (Top Bar + Slide-Out Panel) and update the map
function applyFilters() {
    const getCheckedValues = (selector) =>
        Array.from(document.querySelectorAll(selector))
            .filter(cb => cb.checked)
            .map(cb => cb.value);

    let selectedStates = getCheckedValues('.state-checkbox, #filter-panel input[name="state"]');
    let selectedSettings = getCheckedValues('.setting-checkbox, #filter-panel input[name="setting"]');
    let selectedSizes = getCheckedValues('.size-checkbox, #filter-panel input[name="size"]');
    let selectedAid = getCheckedValues('.aid-checkbox, #filter-panel input[name="nba"]');
    let selectedGender = getCheckedValues('.gender-checkbox, #filter-panel input[name="gender"]');
    let selectedType = getCheckedValues('.type-checkbox, #filter-panel input[name="type"]');
    let selectedHBCU = getCheckedValues('.hbcu-checkbox, #filter-panel input[name="hbcu"]');
    let selectedAthletic = getCheckedValues('.athletic-checkbox, #filter-panel input[name="athletics"]');

    // Acceptance Rate Range (combines desktop slider and panel slider)
    let slider1 = document.getElementById('slider-1');
    let slider2 = document.getElementById('slider-2');
    let pSlider1 = document.getElementById('panel-slider-1');
    let pSlider2 = document.getElementById('panel-slider-2');

    let dMin = slider1 ? parseInt(slider1.value) : 1;
    let dMax = slider2 ? parseInt(slider2.value) : 100;
    let pMin = pSlider1 ? parseInt(pSlider1.value) : 1;
    let pMax = pSlider2 ? parseInt(pSlider2.value) : 100;

    let minAcceptance = Math.max(Math.min(dMin, dMax), Math.min(pMin, pMax));
    let maxAcceptance = Math.min(Math.max(dMin, dMax), Math.max(pMin, pMax));

    let filteredColleges = allColleges.filter(college => {
        let matchesState = (selectedStates.length === 0) || selectedStates.includes(college.State);
        let matchesSetting = (selectedSettings.length === 0) || selectedSettings.includes(college.Location);
        let matchesGender = (selectedGender.length === 0) || selectedGender.includes(college['Gender']);
        let matchesType = (selectedType.length === 0) || selectedType.includes(college['Public or Private']);
        let matchesHBCU = (selectedHBCU.length === 0) || selectedHBCU.includes(college['HBCU']);

        let matchesAthletic = (selectedAthletic.length === 0);
        if (!matchesAthletic && college['Athletic Division']) {
            let spreadsheetVal = college['Athletic Division'].toString().trim().toLowerCase();
            selectedAthletic.forEach(filterOption => {
                if (spreadsheetVal.includes(filterOption.toLowerCase().trim())) {
                    matchesAthletic = true;
                }
            });
        }

        let matchesSize = (selectedSizes.length === 0);
        if (!matchesSize && college['Campus Size']) {
            let spreadsheetSize = college['Campus Size'].toLowerCase().trim();
            selectedSizes.forEach(filter => {
                let f = filter.toLowerCase();
                if ((f === "small <5,000" || f === "small") && spreadsheetSize === "small") matchesSize = true;
                if ((f === "medium 5,000-14,999" || f === "medium") && spreadsheetSize === "medium") matchesSize = true;
                if ((f === "large >15,000" || f === "large") && spreadsheetSize === "large") matchesSize = true;
            });
        }

        let matchesAid = (selectedAid.length === 0);
        if (!matchesAid && college['NBA CODE']) {
            let spreadsheetCode = college['NBA CODE'].toUpperCase().trim();
            selectedAid.forEach(filter => {
                if ((filter === "100% Meet Without Loans" || filter === "FC") && spreadsheetCode === "FC") matchesAid = true;
                if ((filter === "100% Meet With Loans" || filter === "CWL") && spreadsheetCode === "CWL") matchesAid = true;
                if ((filter === "100% Meet Without Loans Under Certain Income" || filter === "CWCI") && spreadsheetCode === "CWCI") matchesAid = true;
            });
        }

        let matchesAcceptance = false;
        let isDefaultRange = (minAcceptance === 1 && maxAcceptance === 100);
        if (college['Acceptance Rate']) {
            let rate = parseFloat(college['Acceptance Rate'].replace('%', '').trim());
            if (!isNaN(rate)) {
                if (rate >= minAcceptance && rate <= maxAcceptance) matchesAcceptance = true;
            } else if (isDefaultRange) {
                matchesAcceptance = true;
            }
        } else if (isDefaultRange) {
            matchesAcceptance = true;
        }

        return matchesState && matchesSetting && matchesSize && matchesAid &&
               matchesAcceptance && matchesGender && matchesType && matchesHBCU && matchesAthletic;
    });

    drawPins(filteredColleges);
    currentFilteredColleges = filteredColleges;
    if (typeof renderTileView === 'function') {
        renderTileView(currentFilteredColleges);
    }

    // Highlight active desktop filter buttons
    const toggleActive = (id, isActive) => {
        let btn = document.getElementById(id);
        if (btn) btn.classList.toggle('active-filter', isActive);
    };

    toggleActive('state-dropdown-btn', selectedStates.length > 0);
    toggleActive('setting-dropdown-btn', selectedSettings.length > 0);
    toggleActive('size-dropdown-btn', selectedSizes.length > 0);
    toggleActive('aid-dropdown-btn', selectedAid.length > 0);
    toggleActive('acceptance-dropdown-btn', minAcceptance > 1 || maxAcceptance < 100);
    toggleActive('type-dropdown-btn', selectedType.length > 0);
    toggleActive('mobile-filter-toggle', selectedGender.length > 0 || selectedHBCU.length > 0 || selectedAthletic.length > 0);
    
    const activeFilterCount =
        (selectedStates.length > 0 ? 1 : 0) +
        (selectedSettings.length > 0 ? 1 : 0) +
        (selectedSizes.length > 0 ? 1 : 0) +
        (selectedAid.length > 0 ? 1 : 0) +
        (minAcceptance > 1 || maxAcceptance < 100 ? 1 : 0) +
        (selectedGender.length > 0 ? 1 : 0) +
        (selectedType.length > 0 ? 1 : 0) +
        (selectedHBCU.length > 0 ? 1 : 0) +
        (selectedAthletic.length > 0 ? 1 : 0) +
        (isFavoritesOnlyMode() ? 1 : 0);

    if (typeof updateActiveFilterIndicators === 'function') {
        updateActiveFilterIndicators(activeFilterCount, filteredColleges.length);
    }
}

// --- SMART MENU OPENING AND CLOSING LOGIC ---
function toggleMenu(contentId, event) {
    event.stopPropagation();
    let content = document.getElementById(contentId);
    content.style.display = "";
    let isAlreadyOpen = content.classList.contains('show');

    closeAllDropdowns();

    let panel = document.getElementById('filter-panel');
    if (panel) panel.classList.remove('open');

    if (!isAlreadyOpen) {
        content.classList.add('show');
    }
}

document.getElementById('state-dropdown-btn').addEventListener('click', function(e) { toggleMenu('state-dropdown-content', e); });
document.getElementById('setting-dropdown-btn').addEventListener('click', function(e) { toggleMenu('setting-dropdown-content', e); });
document.getElementById('size-dropdown-btn').addEventListener('click', function(e) { toggleMenu('size-dropdown-content', e); });
document.getElementById('aid-dropdown-btn').addEventListener('click', function(e) { toggleMenu('aid-dropdown-content', e); });
document.getElementById('acceptance-dropdown-btn').addEventListener('click', function(e) { toggleMenu('acceptance-dropdown-content', e); });
document.getElementById('type-dropdown-btn').addEventListener('click', function(e) { toggleMenu('type-dropdown-content', e); });

function closeAllDropdowns() {
    let dropdowns = document.querySelectorAll('.dropdown-content');
    for (let i = 0; i < dropdowns.length; i++) {
        dropdowns[i].classList.remove('show');
    }
}

window.addEventListener('click', function(event) {
    if (!event.target.matches('.dropbtn') && !event.target.closest('.dropdown-content')) {
        closeAllDropdowns();
    }
});

// ==========================================
// --- CROSS-PLATFORM FAVORITES DRAG & DROP ---
// ==========================================
let draggedCard = null;
let favDragState = null;

// 1. Listen for clicks on the heart button in the Side Panel
document.getElementById('panel-favorite-btn').addEventListener('click', function() {
    if (!currentlyOpenCollege) return;

    let collegeName = currentlyOpenCollege.Name;
    let favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];

    let existingIndex = favorites.findIndex(fav => fav.name === collegeName);

    if (existingIndex !== -1) {
        favorites.splice(existingIndex, 1);
    } else {
        favorites.push({ name: collegeName, category: 'target' });
    }

    localStorage.setItem('myFavoriteColleges', JSON.stringify(favorites));
    checkFavoriteStatus();

    if (typeof renderFavoritesList === 'function') {
        renderFavoritesList();
    }
    applyFilters();
});

// 2. Check if the currently open college is a favorite
function checkFavoriteStatus() {
    if (!currentlyOpenCollege) return;
    let favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    let heartIcon = document.getElementById('panel-heart-icon');
    if (!heartIcon) return;

    let isFav = favorites.some(fav => fav.name === currentlyOpenCollege.Name);

    if (isFav) {
        heartIcon.setAttribute('fill', '#111111');
        heartIcon.setAttribute('stroke', '#111111');
    } else {
        heartIcon.setAttribute('fill', 'none');
        heartIcon.setAttribute('stroke', '#111111');
    }
}

// 3. Open the Favorites Panel
document.getElementById('nav-favorites-btn').addEventListener('click', function() {
    renderFavoritesList();
    document.getElementById('favorites-panel').classList.add('open');
});

// 4. Close the Favorites Panel
document.getElementById('close-favorites').addEventListener('click', function() {
    document.getElementById('favorites-panel').classList.remove('open');
});

function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.fav-card:not(.dragging):not(.fav-drag-ghost)')];

    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;

        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function findZoneForDragPoint(clientX, clientY) {
    const zones = [...document.querySelectorAll('.category-zone')];
    if (zones.length === 0) return null;

    // Direct hit test first
    for (const zone of zones) {
        const rect = zone.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom && clientX >= rect.left - 20 && clientX <= rect.right + 20) {
            return zone;
        }
    }

    // If hovering above Reach (e.g., over the color legend/header while auto-scrolling up), pick Reach
    const firstRect = zones[0].getBoundingClientRect();
    if (clientY < firstRect.top) return zones[0];

    // If below Safety, pick Safety
    const lastRect = zones[zones.length - 1].getBoundingClientRect();
    if (clientY > lastRect.bottom) return zones[zones.length - 1];

    // Nearest zone fallback
    return zones.reduce((best, zone) => {
        const r = zone.getBoundingClientRect();
        const center = (r.top + r.bottom) / 2;
        const dist = Math.abs(clientY - center);
        return (!best || dist < best.dist) ? { zone, dist } : best;
    }, null)?.zone || null;
}

function stopFavoritesAutoScroll() {
    const listEl = document.getElementById('favorites-list');
    if (favDragState && favDragState.rafId) {
        cancelAnimationFrame(favDragState.rafId);
        favDragState.rafId = null;
    }
    if (listEl) {
        listEl.classList.remove('drag-scrolling-top', 'drag-scrolling-bottom');
    }
}

function updateFavoritesDragPosition(clientX, clientY) {
    if (!favDragState) return;
    favDragState.lastX = clientX;
    favDragState.lastY = clientY;

    const { ghost, offsetX, offsetY } = favDragState;
    if (ghost) {
        ghost.style.left = `${clientX - offsetX}px`;
        ghost.style.top = `${clientY - offsetY}px`;
    }

    const listEl = document.getElementById('favorites-list');
    const panelEl = document.getElementById('favorites-panel');
    const zones = [...document.querySelectorAll('.category-zone')];

    // Highlight active zone
    const targetZone = findZoneForDragPoint(clientX, clientY);
    zones.forEach(z => z.classList.toggle('drag-target-zone', z === targetZone));

    // Reorder cards live inside the hovered zone (moving other colleges out of the way)
    if (targetZone && favDragState.sourceCard) {
        const zoneContent = targetZone.querySelector('.zone-content');
        if (zoneContent) {
            const afterEl = getDragAfterElement(zoneContent, clientY);
            if (afterEl == null) {
                if (zoneContent.lastElementChild !== favDragState.sourceCard) {
                    zoneContent.appendChild(favDragState.sourceCard);
                }
            } else if (afterEl !== favDragState.sourceCard && zoneContent.children[Array.from(zoneContent.children).indexOf(afterEl) - 1] !== favDragState.sourceCard) {
                zoneContent.insertBefore(favDragState.sourceCard, afterEl);
            }
        }
    }

    // Auto-scroll when hovering near the top (including overlapping the color legend/header) or bottom
    if (!listEl) return;
    const listRect = listEl.getBoundingClientRect();
    const panelRect = panelEl ? panelEl.getBoundingClientRect() : listRect;

    // Top trigger extends above #favorites-list into the color legend/header so dragging to Reach scrolls up easily
    const topZoneEdge = Math.max(panelRect.top + 12, listRect.top - 90);
    const topHotzone = listRect.top + 64;
    const bottomHotzone = listRect.bottom - 64;

    let scrollDelta = 0;
    listEl.classList.remove('drag-scrolling-top', 'drag-scrolling-bottom');

    if (clientY <= topHotzone && listEl.scrollTop > 0) {
        const depth = Math.min(1, Math.max(0.2, (topHotzone - clientY) / Math.max(1, topHotzone - topZoneEdge)));
        scrollDelta = -Math.round(5 + depth * 15);
        listEl.classList.add('drag-scrolling-top');
    } else if (clientY >= bottomHotzone && listEl.scrollTop < (listEl.scrollHeight - listEl.clientHeight)) {
        const depth = Math.min(1, Math.max(0.2, (clientY - bottomHotzone) / 70));
        scrollDelta = Math.round(5 + depth * 15);
        listEl.classList.add('drag-scrolling-bottom');
    }

    favDragState.scrollDelta = scrollDelta;

    if (scrollDelta !== 0 && !favDragState.rafId) {
        const stepScroll = () => {
            if (!favDragState || !favDragState.scrollDelta) {
                if (favDragState) favDragState.rafId = null;
                return;
            }
            const prevTop = listEl.scrollTop;
            listEl.scrollTop += favDragState.scrollDelta;

            if (listEl.scrollTop !== prevTop) {
                const z = findZoneForDragPoint(favDragState.lastX, favDragState.lastY);
                if (z && favDragState.sourceCard) {
                    const zc = z.querySelector('.zone-content');
                    const afterEl = getDragAfterElement(zc, favDragState.lastY);
                    if (afterEl == null) zc.appendChild(favDragState.sourceCard);
                    else if (afterEl !== favDragState.sourceCard) zc.insertBefore(favDragState.sourceCard, afterEl);
                }
                favDragState.rafId = requestAnimationFrame(stepScroll);
            } else {
                favDragState.rafId = null;
            }
        };
        favDragState.rafId = requestAnimationFrame(stepScroll);
    }
}

function finishFavoritesDrag(commitSave) {
    if (!favDragState) return;
    stopFavoritesAutoScroll();

    const { sourceCard, ghost, moved } = favDragState;
    if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
    if (sourceCard) {
        sourceCard.classList.remove('dragging', 'drag-source-hidden');
        if (moved) {
            sourceCard.dataset.justDragged = 'true';
            setTimeout(() => { delete sourceCard.dataset.justDragged; }, 120);
        }
    }

    document.querySelectorAll('.category-zone').forEach(z => z.classList.remove('drag-target-zone'));
    document.body.classList.remove('favorites-dragging');

    window.removeEventListener('pointermove', onFavoritesPointerMove);
    window.removeEventListener('pointerup', onFavoritesPointerUp);
    window.removeEventListener('pointercancel', onFavoritesPointerCancel);

    draggedCard = null;
    favDragState = null;

    if (commitSave && moved) {
        saveNewFavoritesOrder();
    }
}

function onFavoritesPointerMove(e) {
    if (!favDragState) return;
    const dx = e.clientX - favDragState.startX;
    const dy = e.clientY - favDragState.startY;

    if (!favDragState.moved && Math.hypot(dx, dy) < 7) return;

    if (!favDragState.moved) {
        favDragState.moved = true;
        document.body.classList.add('favorites-dragging');
        favDragState.sourceCard.classList.add('dragging', 'drag-source-hidden');

        const rect = favDragState.sourceCard.getBoundingClientRect();
        const ghost = favDragState.sourceCard.cloneNode(true);
        ghost.classList.add('fav-drag-ghost');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        document.body.appendChild(ghost);
        favDragState.ghost = ghost;
    }

    if (e.cancelable) e.preventDefault();
    updateFavoritesDragPosition(e.clientX, e.clientY);
}

function onFavoritesPointerUp() {
    finishFavoritesDrag(true);
}

function onFavoritesPointerCancel() {
    finishFavoritesDrag(false);
}

// 5. Build the Picture Cards AND Setup Cross-Platform Pointer Drag/Drop
function renderFavoritesList() {
    document.querySelector('#zone-reach .zone-content').innerHTML = "";
    document.querySelector('#zone-target .zone-content').innerHTML = "";
    document.querySelector('#zone-safety .zone-content').innerHTML = "";

    let favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];

    if (favorites.length === 0) {
        document.querySelector('#zone-target .zone-content').innerHTML = "<p style='text-align:center; color:#666;'>You haven't saved any colleges yet!</p>";
        return;
    }

    favorites.forEach(favObj => {
        let collegeName = favObj.name;
        let category = favObj.category || 'target';

        let collegeData = allColleges.find(c => c.Name === collegeName);

        if (collegeData) {
            let photoUrl = collegeData['Photo 1'] || "https://via.placeholder.com/60x60?text=No+Photo";
            let city = collegeData.City || "";
            let state = collegeData.State || "";

            let card = document.createElement('div');
            card.className = "fav-card";
            card.setAttribute('draggable', 'false');
            card.setAttribute('data-name', collegeName);

            card.innerHTML = `
                <img src="${photoUrl}" alt="${collegeName}">
                <div class="fav-card-info">
                    <h3>${collegeName}</h3>
                    <p>${city}, ${state}</p>
                </div>
            `;

            card.addEventListener('pointerdown', function(e) {
                if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
                const rect = card.getBoundingClientRect();
                draggedCard = card;
                favDragState = {
                    sourceCard: card,
                    ghost: null,
                    startX: e.clientX,
                    startY: e.clientY,
                    lastX: e.clientX,
                    lastY: e.clientY,
                    offsetX: e.clientX - rect.left,
                    offsetY: e.clientY - rect.top,
                    moved: false,
                    scrollDelta: 0,
                    rafId: null
                };

                window.addEventListener('pointermove', onFavoritesPointerMove, { passive: false });
                window.addEventListener('pointerup', onFavoritesPointerUp);
                window.addEventListener('pointercancel', onFavoritesPointerCancel);
            });

            card.addEventListener('click', function() {
                if (card.dataset.justDragged === 'true') return;
                map.flyTo([collegeData.Latitude, collegeData.Longitude], 15);
                openPanel(collegeData);
            });

            let targetZone = document.querySelector(`#zone-${category} .zone-content`);
            if (targetZone) targetZone.appendChild(card);
        }
    });
}

// 8. Reads the screen from top to bottom and saves the exact order
function saveNewFavoritesOrder() {
    let newFavoritesList = [];
    const zones = document.querySelectorAll('.category-zone');

    zones.forEach(zone => {
        let category = zone.getAttribute('data-category');
        let cards = zone.querySelectorAll('.fav-card');

        cards.forEach(card => {
            let name = card.getAttribute('data-name');
            newFavoritesList.push({ name: name, category: category });
        });
    });

    localStorage.setItem('myFavoriteColleges', JSON.stringify(newFavoritesList));
    applyFilters();
}

// --- EMAIL POPUP LOGIC ---
const emailPopup = document.getElementById('email-popup');
const closePopupBtn = document.getElementById('close-email-popup');

// Glide the newsletter popup up from the bottom shortly after load
if (emailPopup) {
    setTimeout(() => {
        emailPopup.classList.remove('hidden');
    }, 700);
}
// Listen for clicks on the X button to hide the box
if (closePopupBtn) {
    closePopupBtn.addEventListener('click', function() {
        emailPopup.classList.add('hidden'); 
    });
}
// ==========================================
// --- TILE BUTTON HARD RESET ---
// ==========================================
const tileBtn = document.getElementById('nav-tile-btn');
const tilePanel = document.getElementById('tile-view-panel');
const gridIcon = document.getElementById('grid-icon');
const mapIcon = document.getElementById('map-icon');

if (tileBtn) {
    // Using .onclick forcefully wipes out any old, broken event listeners!
    tileBtn.onclick = function(e) {
        e.preventDefault(); 
        
        let panel = document.getElementById('tile-view-panel');
        
        // Safety Alert: If the HTML is missing, this tells us immediately!
        if (!panel) {
           showToast("Tile view panel is missing from index.html.");
            return;
        }

        // Toggle the panel on and off
        let isActive = panel.classList.toggle('active');
        
        let gIcon = document.getElementById('grid-icon');
        let mIcon = document.getElementById('map-icon');
        
        if (isActive) {
            // OPEN MODE
            if (gIcon) gIcon.style.display = 'none';
            if (mIcon) mIcon.style.display = 'block';
            
            // Attempt to load the tiles
            try {
                if (typeof renderTileView === 'function') {
                    renderTileView(currentFilteredColleges);
                }
            } catch (err) {
                console.log("Tile render skipped for now.");
            }
        } else {
            // CLOSED MODE
            if (gIcon) gIcon.style.display = 'block';
            if (mIcon) mIcon.style.display = 'none';
        }
    };
}
// 2. Render the Grid dynamically based on active filters
function renderTileView(collegesToRender) {
    const grid = document.getElementById('tile-grid');
    if (!grid) return;
    grid.innerHTML = ""; // Clear old tiles

    const pinIconSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`;

    collegesToRender.forEach(college => {
        let tile = document.createElement('div');
        tile.className = "college-tile";

        let photoUrl = college['Photo 1'] || "https://via.placeholder.com/300x200?text=No+Photo";
        let city = college.City || "City";
        let state = college.State || "State";
        let acceptance = college['Acceptance Rate'] || "N/A";
        let type = college['Public or Private'] || "N/A";
        let shortDist = typeof getShortDistanceLabel === 'function' ? getShortDistanceLabel(college) : '';
        let distanceBadgeHTML = shortDist
            ? `<span class="tile-distance-badge">${pinIconSvg}<span>${shortDist}</span></span>`
            : '';

        tile.innerHTML = `
            <div class="tile-img-wrap">
                <img src="${photoUrl}" alt="${college.Name}">
                ${distanceBadgeHTML}
            </div>
            <div class="college-tile-info">
                <div>
                    <h3>${college.Name}</h3>
                    <h4>${city}, ${state}</h4>
                </div>
                <p>Acceptance: ${acceptance} • ${type}</p>
            </div>
        `;

        // Connect the tile directly to your existing side-panel logic
        tile.addEventListener('click', function() {
            openPanel(college);
        });

        grid.appendChild(tile);
    });
}

// --- PROMO POPUP LOGIC ---
const promoPopup = document.getElementById('promo-popup');
const closePromoBtn = document.getElementById('close-promo-popup');

// 1. Close Button Logic for the Promo
if (closePromoBtn) {
    closePromoBtn.addEventListener('click', function() {
        promoPopup.classList.add('hidden');
    });
}

// 2. The 1-Minute Timer (60,000 milliseconds)
setTimeout(function() {
    // Check if the email popup is currently open
    if (!emailPopup.classList.contains('hidden')) {
        // Measure the email popup's height, add 20px for the bottom margin, and 20px for a gap
        let emailHeight = emailPopup.offsetHeight;
        promoPopup.style.bottom = (20 + emailHeight + 20) + "px";
    } else {
        // If email popup is already gone, put the promo at the normal bottom corner
        promoPopup.style.bottom = "20px";
    }
    
    // Fade it in!
    promoPopup.classList.remove('hidden');
}, 60000); // <-- 60000 ms = 1 minute

// 3. Make the promo slide down IF the user closes the email popup!
if (closePopupBtn) {
    closePopupBtn.addEventListener('click', function() {
        // If the promo popup is currently visible and stacked, slide it down
        if (!promoPopup.classList.contains('hidden')) {
            promoPopup.style.bottom = "20px";
        }
    });
}

// --- REPORT ISSUE MODAL LOGIC ---
const reportModal = document.getElementById('report-modal');
const openReportBtn = document.getElementById('open-report-btn');
const closeReportBtn = document.getElementById('close-report-btn');
const hiddenCollegeInput = document.getElementById('hidden-college-name');
const displayCollegeName = document.getElementById('report-college-name');

// SAFETY CHECK: Only run this code if the button actually exists on the screen!
if (openReportBtn) {
    // 1. Open the modal
    openReportBtn.addEventListener('click', () => {
        // Fallback name just in case the college variable wasn't set properly
        let collegeName = "Unknown College";
        
        // Check if we saved the current college name when we clicked the map marker
        if (window.currentViewedCollege && window.currentViewedCollege.name) {
            collegeName = window.currentViewedCollege.name;
        } else if (document.getElementById('panel-title')) {
            // Backup: Grab the name directly from the side panel title!
            collegeName = document.getElementById('panel-title').innerText;
        }

        displayCollegeName.innerText = "For: " + collegeName;
        hiddenCollegeInput.value = collegeName;
        
        // Force the modal to show
        reportModal.style.display = 'flex';
    });
}

if (closeReportBtn) {
    // 2. Close the modal
    closeReportBtn.addEventListener('click', () => {
        reportModal.style.display = 'none';
    });
}

// 3. Close if clicked outside the box
if (reportModal) {
    window.addEventListener('click', (e) => {
        if (e.target === reportModal) {
            reportModal.style.display = 'none';
        }
    });
}

// --- COPY FAVORITES LIST LOGIC ---
const copyFavBtn = document.getElementById('copy-favorites-btn');

if (copyFavBtn) {
    copyFavBtn.addEventListener('click', () => {
        try {
            // 1. Grab the list of saved names directly from the browser's memory
            let favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];

            if (favorites.length === 0) {
                showToast("Your favorites list is empty.");
                return;
            }

            // 2. Group colleges by category
            const grouped = favorites.reduce((acc, fav) => {
                // Safety check for older saved data
                let cat = (typeof fav === 'string') ? 'target' : (fav.category || 'target');
                if (!acc[cat]) acc[cat] = [];
                acc[cat].push(fav);
                return acc;
            }, {});

            // 3. Define the exact top-to-bottom order we want
            const order = ['reach', 'target', 'safety'];
            
            // 4. Build the final text blocks
            let textToCopy = order.map(cat => {
                // If there are no colleges in this category, skip it!
                if (!grouped[cat] || grouped[cat].length === 0) return ""; 
                
                // Capitalize the title (e.g. "reach" -> "Reach")
                let title = cat.charAt(0).toUpperCase() + cat.slice(1);
                
                // Build the list of colleges for this specific category
                let collegeLines = grouped[cat].map(favObj => {
                    let collegeName = (typeof favObj === 'string') ? favObj : favObj.name;
                    let collegeData = allColleges.find(c => c.Name === collegeName);
                    
                    let rate = (collegeData && collegeData["Acceptance Rate"]) ? collegeData["Acceptance Rate"] : "N/A";
                    let city = (collegeData && collegeData["City"]) ? collegeData["City"] : "Unknown City";
                    let state = (collegeData && collegeData["State"]) ? collegeData["State"] : "Unknown State";
                    
                    return `${collegeName}, ${rate} Acceptance Rate\n${city}, ${state}`;
                }).join('\n\n');
                
                // Combine the Title and the Colleges
                return `${title}\n\n${collegeLines}`;
                
            }).filter(block => block !== "").join('\n\n\n'); // 3 line breaks between different categories

            // 5. Copy to clipboard
            navigator.clipboard.writeText(textToCopy).then(() => {
                copyFavBtn.innerText = "Copied";
                setTimeout(() => {
                    copyFavBtn.innerText = "Copy List";
                }, 5000);
            });
            
        } catch (error) {
            showToast("Couldn't copy your list. Try clearing your browser cache.");
            console.error("Copy Error: ", error);
        }
    });
}

// --- SMART STICKY NAVIGATION LOGIC ---
document.addEventListener('scroll', function() {
    const nav = document.getElementById('super-nav');
    if (!nav) return;

    // Get the bottom edge position of the navigation bar
    const navBottom = nav.getBoundingClientRect().bottom;

    // Find all sections that are explicitly white
    // .phase-3 is your white block on the Application page
    // .white-section is a class you can add to ANY other white block on other pages!
    const whiteBlocks = document.querySelectorAll('.phase-3, .white-section');

    let isOverWhite = false;

    whiteBlocks.forEach(block => {
        const rect = block.getBoundingClientRect();
        
        // If the navbar is actively overlapping this specific block
        if (rect.top <= navBottom && rect.bottom >= navBottom) {
            isOverWhite = true;
        }
    });

    // If we are over a white section AND we've scrolled down a little bit (so it stays normal at the absolute top of the page)
    if (isOverWhite && window.scrollY > 20) {
        nav.classList.add('nav-blue');
    } else {
        nav.classList.remove('nav-blue');
    }
});

// ==========================================
// --- MAIN NAVIGATION HAMBURGER MENU ---
// ==========================================
const mainNavToggle = document.getElementById('mobile-nav-toggle');
const mainNavLinks = document.getElementById('super-nav-links');

if (mainNavToggle && mainNavLinks) {
    // 1. Toggle the menu when clicking the hamburger
    mainNavToggle.addEventListener('click', function(e) {
        e.stopPropagation(); // Stops the click from immediately closing the menu
        mainNavLinks.classList.toggle('open');
    });

    // 2. Automatically close the menu if the user taps anywhere else on the screen
    window.addEventListener('click', function(e) {
        if (!e.target.closest('#super-nav')) {
            mainNavLinks.classList.remove('open');
        }
    });
}

// ==========================================
// --- DYNAMIC SEARCH BAR PLACEHOLDER ---
// ==========================================
const searchInput = document.getElementById('college-search');

function updateSearchPlaceholder() {
    if (searchInput) {
        // If the screen is 850px or smaller (Phone/Tablet)
        if (window.innerWidth <= 850) {
            searchInput.placeholder = "Search...";
        } 
        // If the screen is larger than 850px (Laptop/Desktop)
        else {
            searchInput.placeholder = "Find Your College...";
        }
    }
}

// 1. Run it immediately when the page first loads
updateSearchPlaceholder();

// 2. Automatically update it if the user resizes their window or rotates their phone
window.addEventListener('resize', updateSearchPlaceholder);

// ==========================================
// --- NEW UNIFIED FILTER PANEL LOGIC ---
// ==========================================

const filterPanel = document.getElementById('filter-panel');
const closeFilterBtn = document.getElementById('close-filter-panel');
const applyFiltersBtn = document.getElementById('apply-filters-btn');

// Grab BOTH the mobile toggle icon AND the tablet "Filters" text button
const filterButtons = document.querySelectorAll('#mobile-filter-toggle, #desktop-filter-btn');

if (filterPanel) {
    
    // 1. Open Panel when clicking any "Filter" button
    filterButtons.forEach(btn => {
        if (btn) {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                closeAllDropdowns();filterPanel.classList.add('open');
            });
        }
    });

    // 2. Close Panel when clicking the "X"
    if (closeFilterBtn) {
        closeFilterBtn.addEventListener('click', () => {
            filterPanel.classList.remove('open');
        });
    }
// ==========================================
    // 3. LIVE UPDATE ENGINE & MASTER MATCHER
    // ==========================================

const updateMapFilters = () => applyFilters();        
    // --- E. ATTACH THE LIVE LISTENERS ---
    
    // THE FIX: "Event Delegation" watches the entire panel for ANY clicks, preventing loading bugs!
    if (filterPanel) {
        filterPanel.addEventListener('change', function(e) {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') {
                updateMapFilters();
            }
        });
    }

    // Make the Reset buttons trigger a Live Update too!
    document.querySelectorAll('.flat-reset-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            let optionsBox = this.closest('.flat-filter-block').querySelector('.flat-filter-options');
            
            if (optionsBox) {
                optionsBox.querySelectorAll('input').forEach(input => input.checked = false);
                let select = optionsBox.querySelector('select');
                if (select) select.selectedIndex = 0;
                
                // Force the map to update the second you hit Reset
                updateMapFilters();
            }
        });
    });

    // --- PANEL DUAL-SLIDER MATH ---
    let pSlider1 = document.getElementById('panel-slider-1');
    let pSlider2 = document.getElementById('panel-slider-2');
    let pTooltip1 = document.getElementById('panel-tooltip-1');
    let pTooltip2 = document.getElementById('panel-tooltip-2');
    let pFill = document.getElementById('panel-slider-fill');
    let minGap = 1;

    function updatePanelSliderUI(event) {
        if(!pSlider1 || !pSlider2) return;
        let val1 = parseInt(pSlider1.value);
        let val2 = parseInt(pSlider2.value);

        // Prevent them from crossing
        if (event && event.target.id === 'panel-slider-1') {
            if (val1 > val2 - minGap) { val1 = val2 - minGap; pSlider1.value = val1; }
        } else if (event && event.target.id === 'panel-slider-2') {
            if (val2 < val1 + minGap) { val2 = val1 + minGap; pSlider2.value = val2; }
        } else {
            if (val1 > val2) { let temp = val1; val1 = val2; val2 = temp; }
        }

        let percent1 = ((val1 - 1) / 99) * 100;
        let percent2 = ((val2 - 1) / 99) * 100;

        // Exact center pixel math
        let exactLeft1 = `calc(${percent1}% + ${8 - (percent1 * 0.16)}px)`;
        let exactLeft2 = `calc(${percent2}% + ${8 - (percent2 * 0.16)}px)`;
        let exactWidth = `calc(${percent2 - percent1}% - ${(percent2 - percent1) * 0.16}px)`;

        if(pFill) {
            pFill.style.left = exactLeft1;
            pFill.style.width = exactWidth;
        }
        if(pTooltip1 && pTooltip2) {
            pTooltip1.innerText = val1 + "%";
            pTooltip2.innerText = val2 + "%";
            pTooltip1.style.left = exactLeft1;
            pTooltip2.style.left = exactLeft2;
        }
    }

    // Attach listeners to update UI and Map instantly
    if(pSlider1 && pSlider2) {
        pSlider1.addEventListener('input', function(e) { updatePanelSliderUI(e); updateMapFilters(); });
        pSlider2.addEventListener('input', function(e) { updatePanelSliderUI(e); updateMapFilters(); });
        updatePanelSliderUI(); // Run once on load to set positions
    }

    // Connect the dedicated Acceptance Reset Button
    let accResetBtn = document.getElementById('reset-panel-acceptance');
    if (accResetBtn) {
        accResetBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation(); // Stop it from triggering the generic reset below
            if(pSlider1 && pSlider2) {
                pSlider1.value = 1;
                pSlider2.value = 100;
                updatePanelSliderUI();
                updateMapFilters();
            }
        });
    }

    // Change the bottom button from "View Results" to a simple "Close Menu" button
    if (applyFiltersBtn) {
        applyFiltersBtn.innerText = "View Filters";
        let newApplyBtn = applyFiltersBtn.cloneNode(true);
        applyFiltersBtn.parentNode.replaceChild(newApplyBtn, applyFiltersBtn);
        
        newApplyBtn.addEventListener('click', () => {
            filterPanel.classList.remove('open');
            map.setView(startCenter, startZoom); 
        });
    }

    // Reset ALL filters (both slide-out panel and top bar)
    const resetAllFiltersBtn = document.getElementById('reset-all-filters-btn');
    if (resetAllFiltersBtn) {
        resetAllFiltersBtn.addEventListener('click', (e) => {
            e.preventDefault();

            // 1. Uncheck every filter checkbox on the page
            document.querySelectorAll('#filter-panel input[type="checkbox"], #desktop-filters-wrapper input[type="checkbox"]').forEach(cb => {
                cb.checked = false;
            });

            // 2. Reset any dropdown selects in the panel
            document.querySelectorAll('#filter-panel select').forEach(sel => {
                sel.selectedIndex = 0;
            });

            // 3. Reset the panel acceptance rate slider
            if (pSlider1 && pSlider2) {
                pSlider1.value = 1;
                pSlider2.value = 100;
                updatePanelSliderUI();
            }

            // 4. Reset the desktop top-bar acceptance rate slider
            let dSlider1 = document.getElementById('slider-1');
            let dSlider2 = document.getElementById('slider-2');
            if (dSlider1 && dSlider2) {
                dSlider1.value = 1;
                dSlider2.value = 100;
                dSlider1.dispatchEvent(new Event('input'));
            }

            // 5. Refresh map pins, grid tiles, and active button highlights
            applyFilters();
        });
    }

    // 4. Stop clicks INSIDE the panel from accidentally closing it
    filterPanel.addEventListener('click', (e) => e.stopPropagation());

    // 5. Close panel if the user clicks anywhere else on the map
    document.addEventListener('click', function(e) {
        if (filterPanel.classList.contains('open')) {
            filterPanel.classList.remove('open');
        }
    });
}

// ==========================================
// --- COMPARE COLLEGES LOGIC ---
// ==========================================
let collegesToCompare = []; 

function closeSingleCollegePanel() {
    const sidePanel = document.getElementById('side-panel');
    if (sidePanel && sidePanel.classList.contains('open')) {
        sidePanel.classList.remove('open');
        if (typeof slideInterval !== 'undefined') clearInterval(slideInterval);
        if (typeof activeMarker !== 'undefined' && activeMarker) {
            activeMarker.setIcon(activeMarker._baseIcon || defaultIcon);
            activeMarker = null;
        }
    }
}

function addToCompare(college) {
    // 1. Check if it's already selected (Do nothing silently)
    if (collegesToCompare.some(c => c.Name === college.Name)) return;

    // 2. Add it to the list
    if (collegesToCompare.length < 2) {
        collegesToCompare.push(college);
    } else {
        collegesToCompare[1] = college;
    }

    // 3. Slide up and update the Tray
    updateCompareTrayUI();

    // 4. On phones, close the college panel after picking the 1st school so they can browse for the 2nd;
    //    when 2 schools are picked, close the panel and open Compare automatically
    if (collegesToCompare.length === 1) {
        if (window.innerWidth <= 850) {
            closeSingleCollegePanel();
        }
    } else if (collegesToCompare.length === 2) {
        closeSingleCollegePanel();
        renderCompareModal();
    }
}

function updateCompareTrayUI() {
    let tray = document.getElementById('compare-tray');
    if (!tray) return;

    const hasAny = collegesToCompare.length > 0;
    tray.classList.toggle('show-tray', hasAny);
    document.body.classList.toggle('compare-tray-active', hasAny);

    const trayHint = document.getElementById('compare-tray-hint');
    if (trayHint) {
        trayHint.classList.toggle('hidden', collegesToCompare.length !== 1);
    }

    // Update the two little squares
    for (let i = 0; i < 2; i++) {
        let slot = document.getElementById(`tray-slot-${i}`);
        if (!slot) continue;

        let college = collegesToCompare[i];
        if (college) {
            let photoUrl = college['Photo 1'] || "https://via.placeholder.com/100x100?text=No+Photo";
            slot.className = "compare-slot filled";
            slot.innerHTML = `
                <button class="slot-remove-btn" onclick="removeFromCompare(${i}, event)" aria-label="Remove from compare"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
                <img src="${photoUrl}" class="slot-img" alt="photo">
                <div class="slot-name">${college.Name}</div>
            `;
        } else {
            slot.className = "compare-slot";
            slot.innerHTML = `<span class="empty-plus">+</span>`;
        }
    }
}

// Master Remove Function (Works from Tray AND Modal)
window.removeFromCompare = function(index, event) {
    if (event) event.stopPropagation();

    collegesToCompare.splice(index, 1);
    updateCompareTrayUI();

    let modal = document.getElementById('compare-modal');
    if (modal && modal.classList.contains('show')) {
        modal.classList.remove('show');
    }
};

function renderCompareModal() {
    let modal = document.getElementById('compare-modal');
    let block1 = document.getElementById('compare-block-1');
    let block2 = document.getElementById('compare-block-2');

    block1.innerHTML = generateCompareHTML(collegesToCompare[0], 0);
    block2.innerHTML = generateCompareHTML(collegesToCompare[1], 1);

    const compareTravel1 = block1.querySelector('.compare-travel-times');
    const compareTravel2 = block2.querySelector('.compare-travel-times');
    if (compareTravel1) renderTravelTimesInto(compareTravel1, collegesToCompare[0], false);
    if (compareTravel2) renderTravelTimesInto(compareTravel2, collegesToCompare[1], false);
    renderMobileCompareSheet(collegesToCompare[0], collegesToCompare[1]);
    modal.classList.remove('map-peek');
    updateMobileMapToggleLabel(false);
    modal.classList.add('show');
}

function openCollegeHomePage(el) {
    const url = el.getAttribute('data-url');
    if (url) window.open(url, '_blank');
    else showToast("No website available for this college.");
}

function toggleCompareFavorite(btn) {
    const collegeName = btn.getAttribute('data-college');
    if (!collegeName) return;

    let favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    const existingIndex = favorites.findIndex(fav => (typeof fav === 'string' ? fav : fav.name) === collegeName);
    const heartIcon = btn.querySelector('.compare-heart-svg');

    if (existingIndex !== -1) {
        favorites.splice(existingIndex, 1);
        if (heartIcon) heartIcon.setAttribute('fill', 'none');
    } else {
        favorites.push({ name: collegeName, category: 'target' });
        if (heartIcon) heartIcon.setAttribute('fill', '#111111');
    }

    localStorage.setItem('myFavoriteColleges', JSON.stringify(favorites));
    if (typeof checkFavoriteStatus === 'function') checkFavoriteStatus();
    if (typeof renderFavoritesList === 'function') renderFavoritesList();
    applyFilters();
}

function generateCompareHTML(college, index) {
    const city = college['City'] || 'Unknown City';
    const state = college['State'] || 'Unknown State';
    const photo = college['Photo 1'] || college['Image'] || '';
    const homeUrl = (college['Home Page'] || '').replace(/"/g, '&quot;');
    const safeName = (college.Name || '').replace(/"/g, '&quot;');
    const rankingsHTML = buildRankingsHTML(college);
    const distanceText = getDistanceText(college);

    const favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    const isFav = favorites.some(fav => (typeof fav === 'string' ? fav : fav.name) === college.Name);

    return `
        ${photo ? `<img src="${photo}" alt="${safeName}" class="compare-img">` : ''}
        <div class="compare-card-header">
            <div class="compare-header-spacer"></div>
            <h3 class="compare-title compare-title-link" data-url="${homeUrl}" onclick="openCollegeHomePage(this)">${college.Name}</h3>
            <button class="compare-fav-btn" data-college="${safeName}" onclick="toggleCompareFavorite(this)" aria-label="Toggle Favorite">
                <svg class="compare-heart-svg" width="18" height="18" viewBox="0 0 24 24" fill="${isFav ? '#111111' : 'none'}" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            </button>
        </div>
        <p class="compare-location">${city}, ${state}</p>
        ${distanceText ? `<p class="compare-distance">${distanceText}</p>` : ''}
        ${distanceText ? `<div class="compare-travel-times"></div>` : ''}

        <div class="compare-info-card">
            ${rankingsHTML}
            <div class="stat-circles-wrapper">
                <div class="stat-circles-row">
                    <div class="stat-circle">
                        <span class="stat-circle-label">Acceptance Rate</span>
                        <span class="stat-circle-value">${college['Acceptance Rate'] || 'N/A'}</span>
                    </div>
                    <div class="stat-circle">
                        <span class="stat-circle-label">Tuition</span>
                        <span class="stat-circle-value">${college['Tuition'] || 'N/A'}</span>
                    </div>
                </div>
                <div class="stat-circles-row">
                    <div class="stat-circle">
                        <span class="stat-circle-label">Institution</span>
                        <span class="stat-circle-value">${college['Public or Private'] || 'N/A'}</span>
                    </div>
                </div>
            </div>

            <div class="panel-details-list">
                <b>Total Undergrad Size:</b> ${college['Total Undergrade Size'] || 'N/A'}<br>
                <b>Freshmen Class Size:</b> ${college['Freshmen Class Size'] || 'N/A'}<br>
                <b>Location:</b> ${college['Location'] || 'N/A'}<br>
                <b>Athletic Division:</b> ${college['Division Description'] || 'N/A'}<br>
                <b>Gender:</b> ${college['Gender'] || 'N/A'}<br>
                <b>PWI:</b> ${college['PWI'] || 'N/A'}<br>
                <b>HBCU:</b> ${college['HBCU'] || 'N/A'}
            </div>

            <button onclick="removeFromCompare(${index}, event)" class="compare-remove-btn">
                Remove from Compare
            </button>
        </div>
    `;
}

// Close Modal Button ("X" at the top)
let closeCompareBtn = document.getElementById('close-compare-btn');
if(closeCompareBtn) {
    closeCompareBtn.addEventListener('click', () => {
        document.getElementById('compare-modal').classList.remove('show');
    });
}

// ==========================================
// --- RECENT HISTORY LOGIC ---
// ==========================================

// 1. Saves the college to the browser memory
function saveToHistory(college) {
    let history = JSON.parse(localStorage.getItem('myCollegeHistory')) || [];
    
    // Remove the college if it's already in the list (so we can move it to the top)
    history = history.filter(c => c.Name !== college.Name);
    
    // Add the newly viewed college to the very front of the list
    history.unshift({
        Name: college.Name,
        City: college.City,
        State: college.State,
        Photo: college['Photo 1'] || "https://via.placeholder.com/100x100?text=No+Photo"
    });
    
    // Keep the list clean by only remembering the last 15 colleges
    if (history.length > 15) history.pop();
    
    // Save it back to memory
    localStorage.setItem('myCollegeHistory', JSON.stringify(history));
    
    // If the panel is open while they are clicking around, update it live!
    if (document.getElementById('history-panel').classList.contains('show')) {
        renderHistoryList();
    }
}

// 2. Builds the visual list when you click the button
function renderHistoryList() {
    let historyList = document.getElementById('history-list');
    let history = JSON.parse(localStorage.getItem('myCollegeHistory')) || [];

    historyList.innerHTML = '';

    if (history.length === 0) {
        historyList.innerHTML = '<div class="empty-history">No colleges viewed yet. Start exploring the map!</div>';
        return;
    }

    // Build a mini-card for every college in the history memory
    history.forEach(item => {
        let div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = `
            <img src="${item.Photo}" alt="img">
            <div class="history-item-text">
                <span class="history-item-name">${item.Name}</span>
                <span class="history-item-loc">${item.City || ''}, ${item.State || ''}</span>
            </div>
        `;
        
        // Make the history card clickable!
        div.addEventListener('click', () => {
            // Find the full data for this college from your spreadsheet
            let fullCollegeData = allColleges.find(c => c.Name === item.Name);
            if (fullCollegeData) {
                // Fly the map to it and open the side panel
                map.flyTo([fullCollegeData.Latitude, fullCollegeData.Longitude], 15);
                openPanel(fullCollegeData);
                
                // Hide the history panel so it gets out of the way
                document.getElementById('history-panel').classList.remove('show');
            }
        });
        
        historyList.appendChild(div);
    });
}

// 3. Connect the Buttons
let historyBtn = document.getElementById('history-toggle-btn');
let historyPanel = document.getElementById('history-panel');
let closeHistoryBtn = document.getElementById('close-history-btn');

if (historyBtn && historyPanel) {
    historyBtn.addEventListener('click', () => {
        let isShowing = historyPanel.classList.toggle('show');
        if (isShowing) {
            renderHistoryList(); // Build the list right as it opens
        }
    });
}

if (closeHistoryBtn) {
    closeHistoryBtn.addEventListener('click', () => {
        historyPanel.classList.remove('show');
    });
}

// ==========================================
// --- RANDOM COLLEGE SELECTOR ---
// ==========================================

let randomBtn = document.getElementById('random-college-btn');

if (randomBtn) {
    randomBtn.addEventListener('click', function() {
        
        // 1. SMART LIST SELECTION: 
        // If filters are active (and not empty), use the filtered list. Otherwise, use all colleges.
        let activeList = allColleges; 
        
        if (typeof currentFilteredColleges !== 'undefined' && currentFilteredColleges.length > 0) {
            activeList = currentFilteredColleges;
        }

        // Safety check: Make sure there's actually something to pick from!
        if (!activeList || activeList.length === 0) {
            showToast("No colleges match your current filters.");
            return;
        }

        // 2. THE DICE ROLL: Pick a random number between 0 and the length of the list
        let randomIndex = Math.floor(Math.random() * activeList.length);
        let randomCollege = activeList[randomIndex];

        // 3. THE ACTION: Fly the map to the college and open the side panel
        if (randomCollege.Latitude && randomCollege.Longitude) {
            map.flyTo([randomCollege.Latitude, randomCollege.Longitude], 15);
        }
        
        openPanel(randomCollege);
    });
}

// ==========================================
// --- MOBILE PHOTO SWIPE LOGIC (SEAMLESS TRACK) ---
// ==========================================

let touchStartX = 0;
let touchCurrentX = 0;
let isSwiping = false;

const slideshowContainer = document.getElementById('slideshow-container');

if (slideshowContainer) {
    
    slideshowContainer.addEventListener('touchstart', function(event) {
        let track = document.getElementById('photo-track');
        if (!track || currentPhotos.length <= 1) return; // Don't swipe if only 1 photo
        
        touchStartX = event.touches[0].clientX;
        touchCurrentX = touchStartX;
        isSwiping = true;
        
        // Turn off smooth transition so the track sticks to your finger instantly!
        track.style.transition = 'none';
    }, { passive: true });

    slideshowContainer.addEventListener('touchmove', function(event) {
        let track = document.getElementById('photo-track');
        if (!isSwiping || !track) return;
        
        touchCurrentX = event.touches[0].clientX;
        let deltaX = touchCurrentX - touchStartX;
        
        // Calculate where the track currently is
        let basePosition = -(currentPhotoIndex * 100);
        
        // Move it left and right exactly with the finger
        let movePercent = (deltaX / slideshowContainer.offsetWidth) * 100;
        track.style.transform = `translateX(calc(${basePosition}% + ${movePercent}%))`;
    }, { passive: true });

    slideshowContainer.addEventListener('touchend', function(event) {
        let track = document.getElementById('photo-track');
        if (!isSwiping || !track) return;
        isSwiping = false;
        
        let deltaX = touchCurrentX - touchStartX;
        const swipeThreshold = 50; 
        
        if (deltaX < -swipeThreshold) {
            nextPhotoIndex(); // Swiped Left
        } 
        else if (deltaX > swipeThreshold) {
            prevPhotoIndex(); // Swiped Right
        } else {
            // Didn't drag far enough? Snap back to the center!
            updateSlideshowImage();
        }
    }, { passive: true });
}

// Helper to safely go to the next photo
window.nextPhotoIndex = function() {
    if (typeof currentPhotos === 'undefined' || currentPhotos.length <= 1) return;
    currentPhotoIndex++; 
    updateSlideshowImage();
};

// Helper to safely go to the previous photo
window.prevPhotoIndex = function() {
    if (typeof currentPhotos === 'undefined' || currentPhotos.length <= 1) return;
    currentPhotoIndex--;
    updateSlideshowImage();
};

// Updates the physical track position and handles the infinite teleportation!
function updateSlideshowImage() {
    let track = document.getElementById('photo-track');
    if (track && currentPhotos.length > 1) {
        track.style.transition = 'transform 0.3s ease';
        track.style.transform = `translateX(-${currentPhotoIndex * 100}%)`;

        // THE INFINITE CAROUSEL MAGIC TRICK
        setTimeout(() => {
            if (currentPhotoIndex === currentPhotos.length + 1) {
                // We swiped past the last photo and landed on the fake "First Photo"
                track.style.transition = 'none'; // Turn off animation
                currentPhotoIndex = 1; // Reset memory to the real first photo
                track.style.transform = `translateX(-100%)`; // Invisible Teleport!
            }
            
            if (currentPhotoIndex === 0) {
                // We swiped backwards past the first photo and landed on the fake "Last Photo"
                track.style.transition = 'none'; // Turn off animation
                currentPhotoIndex = currentPhotos.length; // Reset memory to real last photo
                track.style.transform = `translateX(-${currentPhotoIndex * 100}%)`; // Invisible Teleport!
            }
        }, 300); // 300ms waits exactly for our CSS slide animation to finish
    }
    if (typeof resetSlideshowTimer === 'function') resetSlideshowTimer(); 
}

// ==========================================
// --- SEARCH AUTOCOMPLETE & AUTOCORRECT ---
// ==========================================

const searchSuggestionsBox = document.getElementById('search-suggestions');
const searchBarInput = document.getElementById('college-search');

// Helper: calculates spelling distance between two words for typo tolerance
function getEditDistance(a, b) {
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,      // deletion
                matrix[i][j - 1] + 1,      // insertion
                matrix[i - 1][j - 1] + cost // substitution
            );
        }
    }
    return matrix[a.length][b.length];
}

// Helper: checks if a typo-ridden query is close to a name or nickname
function isFuzzyMatch(query, text) {
    if (query.length < 3 || !text) return false;
    const maxTypos = query.length <= 4 ? 1 : 2;
    const words = text.split(/[\s,/-]+/).filter(Boolean);

    // Check against full text or the start of any word in the name/nickname
    for (let word of words) {
        const slice = word.slice(0, Math.max(query.length, word.length));
        if (getEditDistance(query, slice.slice(0, query.length)) <= maxTypos) {
            return true;
        }
    }
    return getEditDistance(query, text.slice(0, query.length)) <= maxTypos;
}

function hideSearchSuggestions() {
    if (searchSuggestionsBox) {
        searchSuggestionsBox.classList.remove('show');
        searchSuggestionsBox.innerHTML = '';
    }
}

function getCollegeSuggestions(rawQuery) {
    const query = rawQuery.trim().toLowerCase();
    if (!query || !allColleges || allColleges.length === 0) return [];

    const tier1 = []; // Starts with query (Name or Nickname)
    const tier2 = []; // Any word in Name starts with query
    const tier3 = []; // Contains query anywhere (Name or Nickname)
    const tier4 = []; // Autocorrect / typo matches

    allColleges.forEach(college => {
        if (!college.Name) return;

        const nameLower = college.Name.toLowerCase();
        const nicknameRaw = college.Nickname ? college.Nickname.toLowerCase() : '';
        const nicknames = nicknameRaw.split(/[,;/]+/).map(n => n.trim()).filter(Boolean);
        const nameWords = nameLower.split(/[\s-]+/);

        if (nameLower.startsWith(query) || nicknames.some(n => n.startsWith(query))) {
            tier1.push(college);
        } else if (nameWords.some(w => w.startsWith(query))) {
            tier2.push(college);
        } else if (nameLower.includes(query) || nicknameRaw.includes(query)) {
            tier3.push(college);
        } else if (isFuzzyMatch(query, nameLower) || nicknames.some(n => isFuzzyMatch(query, n))) {
            tier4.push(college);
        }
    });

    const sortByName = (a, b) => a.Name.localeCompare(b.Name);
    tier1.sort(sortByName);
    tier2.sort(sortByName);
    tier3.sort(sortByName);
    tier4.sort(sortByName);

    return [...tier1, ...tier2, ...tier3, ...tier4].slice(0, 5);
}

function renderSearchSuggestions(matches) {
    if (!searchSuggestionsBox) return;
    searchSuggestionsBox.innerHTML = '';

    if (matches.length === 0) {
        searchSuggestionsBox.classList.remove('show');
        return;
    }

    matches.forEach(college => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';

        const city = college.City || '';
        const state = college.State || '';
        const locationText = [city, state].filter(Boolean).join(', ');

        item.innerHTML = `
            <span class="suggestion-name">${college.Name}</span>
            ${locationText ? `<span class="suggestion-location">${locationText}</span>` : ''}
        `;

        item.addEventListener('click', function(e) {
            e.stopPropagation();
            searchBarInput.value = college.Name;
            hideSearchSuggestions();

            if (college.Latitude && college.Longitude) {
                map.flyTo([college.Latitude, college.Longitude], 15);
            }
            openPanel(college);
        });

        searchSuggestionsBox.appendChild(item);
    });

    searchSuggestionsBox.classList.add('show');
}

if (searchBarInput && searchSuggestionsBox) {
    // Only show suggestions while the user is actively typing
    searchBarInput.addEventListener('input', function() {
        const matches = getCollegeSuggestions(this.value);
        renderSearchSuggestions(matches);
    });

    // Hide suggestions if the user presses Enter
    searchBarInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            hideSearchSuggestions();
        }
    });

    // Hide suggestions when clicking the search or reset buttons
    const sBtn = document.getElementById('search-btn');
    const rBtn = document.getElementById('reset-search-btn');
    if (sBtn) sBtn.addEventListener('click', hideSearchSuggestions);
    if (rBtn) rBtn.addEventListener('click', hideSearchSuggestions);

    // Hide suggestions when clicking anywhere outside the search bar
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.search-group')) {
            hideSearchSuggestions();
        }
    });
}

// ==========================================
// --- TOAST NOTIFICATION HELPER ---
// ==========================================
function showToast(message, options = {}) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast-message';

    const textSpan = document.createElement('span');
    textSpan.innerText = message;
    toast.appendChild(textSpan);

    const dismiss = () => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 250);
    };

    if (options.actionText && typeof options.onAction === 'function') {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'toast-action-btn';
        actionBtn.innerText = options.actionText;
        actionBtn.addEventListener('click', () => {
            options.onAction();
            dismiss();
        });
        toast.appendChild(actionBtn);
    }

    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));

    const duration = options.duration || (options.actionText ? 5200 : 3200);
    setTimeout(dismiss, duration);
}

// ==========================================
// --- SHARED RANKINGS & COMPARE PIN SYNC ---
// ==========================================
const comparePinGroup = L.layerGroup().addTo(map);

function buildRankingsHTML(college) {
    const normalizedCollege = {};
    Object.keys(college).forEach(k => {
        normalizedCollege[k.trim().toLowerCase()] = college[k];
    });

    const rankingSources = [
        { keys: ['us news ranking', 'u.s. news ranking', 'us news'], label: 'US News' },
        { keys: ['wall street journal ranking', 'wsj ranking', 'wall street journal'], label: 'WSJ' },
        { keys: ['linkedin ranking', 'linkedin'], label: 'LinkedIn' },
        { keys: ['niche ranking', 'niche'], label: 'Niche' }
    ];

    const activeRankings = rankingSources
        .map(src => {
            const matchedKey = src.keys.find(k =>
                normalizedCollege[k] !== undefined &&
                normalizedCollege[k] !== null &&
                normalizedCollege[k].toString().trim() !== ''
            );
            let val = matchedKey ? normalizedCollege[matchedKey].toString().trim() : '';
            if (val && /^\d+$/.test(val)) val = `#${val}`;
            return { label: src.label, value: val };
        })
        .filter(item => item.value !== '');

    if (activeRankings.length === 0) return '';

    return `
        <div class="panel-rankings-bar">
            ${activeRankings.map(item => `
                <div class="ranking-item">
                    <span class="ranking-org">${item.label}</span>
                    <span class="ranking-val">${item.value}</span>
                </div>
            `).join('')}
        </div>
    `;
}

function highlightComparePins(colleges) {
    comparePinGroup.clearLayers();
    if (!colleges || colleges.length === 0) return;

    const coords = [];
    const compareIcon = createCustomIcon('#5C4033');

    colleges.forEach(college => {
        if (college && college.Latitude && college.Longitude) {
            const latLng = [parseFloat(college.Latitude), parseFloat(college.Longitude)];
            coords.push(latLng);

            L.marker(latLng, { icon: compareIcon, zIndexOffset: 1000 })
                .bindTooltip(college.Name, {
                    permanent: true,
                    direction: 'top',
                    offset: [0, -36],
                    className: 'compare-pin-tooltip'
                })
                .addTo(comparePinGroup);
        }
    });

    if (coords.length > 0) {
        const isMobile = window.innerWidth <= 850;
        const modalContent = document.querySelector('#compare-modal .compare-modal-content');
        

        const compareModalEl = document.getElementById('compare-modal');
        const isMobilePeek = isMobile && compareModalEl && compareModalEl.classList.contains('map-peek');

        const paddingTopLeft = isMobile ? [32, 56] : [48, 48];
        const paddingBottomRight = isMobile
            ? (isMobilePeek ? [32, 80] : [32, 32])
            : [(modalContent ? modalContent.offsetWidth : 560) + 48, 48];

        map.fitBounds(L.latLngBounds(coords), {
            paddingTopLeft: paddingTopLeft,
            paddingBottomRight: paddingBottomRight,
            maxZoom: 11
        });
    }
}

function clearComparePins() {
    comparePinGroup.clearLayers();
}
// Highlight colleges queued in the compare tray while browsing for a second school
function highlightQueuedComparePins(colleges) {
    comparePinGroup.clearLayers();
    if (!colleges || colleges.length === 0) return;

    const queuedIcon = createCustomIcon('#5C4033');

    colleges.forEach(college => {
        if (college && college.Latitude && college.Longitude) {
            const latLng = [parseFloat(college.Latitude), parseFloat(college.Longitude)];
            const marker = L.marker(latLng, { icon: queuedIcon, zIndexOffset: 900 })
                .bindTooltip(`${college.Name} (Selected to Compare)`, {
                    direction: 'top',
                    offset: [0, -36],
                    className: 'compare-pin-tooltip'
                })
                .addTo(comparePinGroup);

            marker.on('click', () => openPanel(college));
        }
    });
}

// Auto-sync tray visibility, pin highlights, pin isolation, and X clear-both button
const compareModalWatcherEl = document.getElementById('compare-modal');
const compareTrayWatcherEl = document.getElementById('compare-tray');
const closeCompareBtnEl = document.getElementById('close-compare-btn');

if (compareModalWatcherEl || compareTrayWatcherEl) {
    let lastStateKey = '';

    const getQueuedColleges = () => {
        if (typeof collegesToCompare !== 'undefined' && Array.isArray(collegesToCompare)) {
            return collegesToCompare.filter(Boolean);
        }
        return [];
    };

    const syncCompareMapState = () => {
        const queued = getQueuedColleges();

        // Only show the floating tray when at least 1 college is selected
        if (compareTrayWatcherEl) {
            compareTrayWatcherEl.classList.toggle('has-colleges', queued.length > 0);
        }

        const isModalOpen = compareModalWatcherEl
            ? compareModalWatcherEl.classList.contains('show') ||
              (window.getComputedStyle(compareModalWatcherEl).display !== 'none' &&
               window.getComputedStyle(compareModalWatcherEl).visibility !== 'hidden')
            : false;

        if (isModalOpen) {
            // 1. Close the single college panel if open
            document.body.classList.add('compare-mode-active');
            const sidePanel = document.getElementById('side-panel');
            if (sidePanel && sidePanel.classList.contains('open')) {
                sidePanel.classList.remove('open');
                if (typeof slideInterval !== 'undefined') clearInterval(slideInterval);
                if (typeof activeMarker !== 'undefined' && activeMarker) {
                    activeMarker.setIcon(activeMarker._baseIcon || defaultIcon);
                    activeMarker = null;
                }
            }

            // 2. Hide all other map pins so ONLY the two compared colleges appear
            if (typeof markerGroup !== 'undefined' && map.hasLayer(markerGroup)) {
                map.removeLayer(markerGroup);
            }

            const titleNodes = compareModalWatcherEl.querySelectorAll('.compare-title');
            const names = Array.from(titleNodes).map(el => el.innerText.trim()).filter(Boolean);
            const stateKey = 'OPEN|' + names.join('|');

            if (stateKey === lastStateKey) return;
            lastStateKey = stateKey;

            const matchedColleges = names
                .map(name => allColleges.find(c => c.Name === name))
                .filter(Boolean);

            setTimeout(() => {
                highlightComparePins(matchedColleges);
            }, 50);
        } else {
            // 1. Restore all normal map pins when compare drawer closes
            document.body.classList.remove('compare-mode-active');
            if (typeof markerGroup !== 'undefined' && !map.hasLayer(markerGroup)) {
                map.addLayer(markerGroup);
            }

            // Reset map back to initial U.S. view whenever exiting Compare mode
            if (lastStateKey.startsWith('OPEN|')) {
                map.flyTo(startCenter, startZoom);
            }

            // 2. Keep any colleges still in the compare tray highlighted in Rich Walnut Brown
            const stateKey = 'CLOSED|' + queued.map(c => c.Name).join('|');
            if (stateKey === lastStateKey) return;
            lastStateKey = stateKey;

            if (queued.length > 0) {
                highlightQueuedComparePins(queued);
            } else {
                clearComparePins();
            }
        }
    };

    // Clicking the X on the Compare panel closes it AND removes both colleges from Compare
    if (closeCompareBtnEl) {
        closeCompareBtnEl.addEventListener('click', () => {
            const clearedBackup = (typeof collegesToCompare !== 'undefined' && Array.isArray(collegesToCompare))
                ? [...collegesToCompare]
                : [];
            if (typeof collegesToCompare !== 'undefined' && Array.isArray(collegesToCompare)) {
                collegesToCompare.length = 0;
            }
            if (typeof updateCompareTrayUI === 'function') {
                updateCompareTrayUI();
            }
            if (compareModalWatcherEl) {
                compareModalWatcherEl.classList.remove('show', 'active', 'open');
                compareModalWatcherEl.style.display = '';
            }
            if (compareModalWatcherEl) {
                compareModalWatcherEl.classList.remove('map-peek');
            }
            updateMobileMapToggleLabel(false);
            if (compareTrayWatcherEl) {
                compareTrayWatcherEl.classList.remove('has-colleges');
            }
            document.body.classList.remove('compare-mode-active');
            document.body.classList.remove('compare-tray-active');
            if (typeof markerGroup !== 'undefined' && !map.hasLayer(markerGroup)) {
                map.addLayer(markerGroup);
            }
            clearComparePins();
            lastStateKey = '';
            map.flyTo(startCenter, startZoom);

            if (clearedBackup.length > 0) {
                showToast("Comparison cleared.", {
                    actionText: "Undo",
                    onAction: () => {
                        collegesToCompare.length = 0;
                        clearedBackup.forEach(c => collegesToCompare.push(c));
                        updateCompareTrayUI();
                        if (collegesToCompare.length === 2) {
                            renderCompareModal();
                        }
                    }
                });
            }
        });
    }

    const compareObserver = new MutationObserver(syncCompareMapState);
    if (compareModalWatcherEl) {
        compareObserver.observe(compareModalWatcherEl, {
            attributes: true,
            attributeFilter: ['style', 'class'],
            childList: true,
            subtree: true
        });
    }
    if (compareTrayWatcherEl) {
        compareObserver.observe(compareTrayWatcherEl, {
            attributes: true,
            attributeFilter: ['style', 'class'],
            childList: true,
            subtree: true
        });
    }

    // Run once on load so the tray starts hidden
    syncCompareMapState();
}

// ==========================================
// --- ZOOM-IN LABELS & FAVORITES-ONLY MAP ---
// ==========================================
function updateZoomPinLabels() {
    const mapEl = document.getElementById('map');
    if (!mapEl) return;
    mapEl.classList.toggle('show-pin-labels', map.getZoom() >= 8);
}

map.on('zoomend', updateZoomPinLabels);
updateZoomPinLabels();

const favoritesOnlyCheckbox = document.getElementById('favorites-only-checkbox');
if (favoritesOnlyCheckbox) {
    favoritesOnlyCheckbox.addEventListener('change', () => {
        if (favoritesOnlyCheckbox.checked) {
            const favMap = getFavoriteCategoryMap();
            if (Object.keys(favMap).length === 0) {
                showToast("Add colleges to your favorites first.");
            }
        }
        applyFilters();
    });
}

// ==========================================
// --- CUSTOM FAVORITES TIER COLOR PICKERS ---
// ==========================================
function applyTierColor(tier, hexColor) {
    tierColors[tier] = hexColor;
    localStorage.setItem('myFavoriteTierColors', JSON.stringify(tierColors));

    // 1. Update the dot color in the Favorites legend
    document.documentElement.style.setProperty(`--tier-${tier}-color`, hexColor);

    // 2. Rebuild that tier's map pin icon
    const newIcon = createCustomIcon(hexColor);
    if (tier === 'reach') reachIcon = newIcon;
    else if (tier === 'target') targetIcon = newIcon;
    else if (tier === 'safety') safetyIcon = newIcon;

    // 3. Live-update matching pins on the map without flickering
    markerGroup.eachLayer(marker => {
        if (marker._tier === tier) {
            marker._baseIcon = newIcon;
            if (marker !== activeMarker) {
                marker.setIcon(newIcon);
            }
        }
    });
}

['reach', 'target', 'safety'].forEach(tier => {
    const picker = document.getElementById(`color-picker-${tier}`);
    document.documentElement.style.setProperty(`--tier-${tier}-color`, tierColors[tier]);

    if (picker) {
        picker.value = tierColors[tier];
        picker.addEventListener('input', (e) => {
            applyTierColor(tier, e.target.value);
        });
    }
});

// ==========================================
// --- USER LOCATION PIN & DISTANCE CALC ---
// ==========================================
const homePinGroup = L.layerGroup().addTo(map);
let userHomeLocation = null;

try {
    userHomeLocation = JSON.parse(localStorage.getItem('myHomeLocation')) || null;
} catch {
    userHomeLocation = null;
}

function createHomePinIcon() {
    return L.divIcon({
        className: 'custom-svg-icon',
        html: `<svg viewBox="0 0 24 24" width="34" height="44" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C7.86 2 4.5 5.36 4.5 9.5C4.5 15.12 12 22 12 22C12 22 19.5 15.12 19.5 9.5C19.5 5.36 16.14 2 12 2Z" fill="#1a1f1b" stroke="#ffffff" stroke-width="1.6"/><path d="M12 6.4L8.2 9.5H9.4V12.8H11.2V10.8H12.8V12.8H14.6V9.5H15.8L12 6.4Z" fill="#ffffff"/></svg>`,
        iconSize: [34, 44],
        iconAnchor: [17, 44]
    });
}

function calculateDistanceMiles(lat1, lon1, lat2, lon2) {
    const toRad = deg => (deg * Math.PI) / 180;
    const R = 3958.8; // Earth radius in miles
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function getDistanceText(college) {
    if (!userHomeLocation || !college || !college.Latitude || !college.Longitude) return '';
    const lat = parseFloat(college.Latitude);
    const lon = parseFloat(college.Longitude);
    if (isNaN(lat) || isNaN(lon)) return '';

    const miles = calculateDistanceMiles(userHomeLocation.lat, userHomeLocation.lon, lat, lon);
    const formatted = miles < 1 ? '< 1 mile' : `${Math.round(miles).toLocaleString()} miles`;
    return `Distance from Home: ${formatted}`;
}

function getShortDistanceLabel(college) {
    if (!userHomeLocation || !college || !college.Latitude || !college.Longitude) return '';
    const lat = parseFloat(college.Latitude);
    const lon = parseFloat(college.Longitude);
    if (isNaN(lat) || isNaN(lon)) return '';

    const miles = calculateDistanceMiles(userHomeLocation.lat, userHomeLocation.lon, lat, lon);
    return miles < 1 ? '< 1 mi away' : `${Math.round(miles).toLocaleString()} mi away`;
}

function refreshOpenPanelsForDistance() {
    const sidePanel = document.getElementById('side-panel');
    if (sidePanel && sidePanel.classList.contains('open') && currentlyOpenCollege) {
        openPanel(currentlyOpenCollege);
    }

    const compareModal = document.getElementById('compare-modal');
    if (compareModal && compareModal.classList.contains('show') && collegesToCompare.length === 2) {
        renderCompareModal();
    }

    const tilePanelEl = document.getElementById('tile-view-panel');
    if (tilePanelEl && tilePanelEl.classList.contains('active') && typeof renderTileView === 'function') {
        renderTileView(currentFilteredColleges);
    }
}

function renderUserHomePin() {
    homePinGroup.clearLayers();

    const navLocBtn = document.getElementById('nav-location-btn');
    const statusBox = document.getElementById('active-location-status');
    const statusText = document.getElementById('active-location-text');

    if (!userHomeLocation) {
        if (navLocBtn) navLocBtn.classList.remove('active-filter');
        if (statusBox) statusBox.classList.add('hidden');
        refreshOpenPanelsForDistance();
        return;
    }

    L.marker([userHomeLocation.lat, userHomeLocation.lon], {
        icon: createHomePinIcon(),
        zIndexOffset: 1100
    })
        .bindTooltip(`Your Location: ${userHomeLocation.label}`, {
            direction: 'top',
            offset: [0, -40],
            className: 'home-pin-tooltip'
        })
        .addTo(homePinGroup);

    if (navLocBtn) navLocBtn.classList.add('active-filter');
    if (statusBox) statusBox.classList.remove('hidden');
    if (statusText) statusText.innerText = userHomeLocation.label;

    refreshOpenPanelsForDistance();
}

const navLocationBtn = document.getElementById('nav-location-btn');
const locationPopover = document.getElementById('location-popover');
const closeLocationPopoverBtn = document.getElementById('close-location-popover');
const locationSearchForm = document.getElementById('location-search-form');
const userLocationInput = document.getElementById('user-location-input');
const userLocationSubmit = document.getElementById('user-location-submit');
const clearLocationBtn = document.getElementById('clear-location-btn');

if (navLocationBtn && locationPopover) {
    navLocationBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllDropdowns();
        const isOpen = locationPopover.classList.toggle('show');
        locationPopover.setAttribute('aria-hidden', String(!isOpen));
        if (isOpen && userLocationInput) {
            userLocationInput.focus();
        }
    });

    if (closeLocationPopoverBtn) {
        closeLocationPopoverBtn.addEventListener('click', () => {
            locationPopover.classList.remove('show');
            locationPopover.setAttribute('aria-hidden', 'true');
        });
    }

    locationPopover.addEventListener('click', (e) => e.stopPropagation());

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.location-pin-wrapper')) {
            locationPopover.classList.remove('show');
            locationPopover.setAttribute('aria-hidden', 'true');
        }
    });
}

if (locationSearchForm && userLocationInput && userLocationSubmit) {
    locationSearchForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const query = userLocationInput.value.trim();
        if (!query) {
            showToast("Enter an address or ZIP code.");
            return;
        }

        userLocationInput.disabled = true;
        userLocationSubmit.disabled = true;
        userLocationSubmit.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span><span>Finding...</span>`;

        try {
            const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
            const response = await fetch(url, { headers: { 'Accept': 'application/json' } });
            if (!response.ok) throw new Error('Geocoding failed');

            const results = await response.json();
            if (!results || results.length === 0) {
                showToast("Location not found. Try a U.S. ZIP code or full address.");
                return;
            }

            const match = results[0];
            userHomeLocation = {
                lat: parseFloat(match.lat),
                lon: parseFloat(match.lon),
                label: query
            };

            localStorage.setItem('myHomeLocation', JSON.stringify(userHomeLocation));
            renderUserHomePin();
            map.flyTo([userHomeLocation.lat, userHomeLocation.lon], 10);

            locationPopover.classList.remove('show');
            locationPopover.setAttribute('aria-hidden', 'true');
            showToast("Location pin placed.");
        } catch (err) {
            console.error("Location Lookup Error:", err);
            showToast("Could not look up that address right now.");
        } finally {
            userLocationInput.disabled = false;
            userLocationSubmit.disabled = false;
            userLocationSubmit.innerText = "Set Pin";
        }
    });
}

if (clearLocationBtn) {
    clearLocationBtn.addEventListener('click', () => {
        userHomeLocation = null;
        localStorage.removeItem('myHomeLocation');
        if (userLocationInput) userLocationInput.value = '';
        renderUserHomePin();
        showToast("Location pin removed.");
    });
}

// Restore saved home pin on page load
renderUserHomePin();

// ==========================================
// --- LIVE ADDRESS AUTOCOMPLETE (US) ---
// ==========================================
const locationSuggestionsEl = document.getElementById('location-suggestions');
let locationDebounceTimer = null;
let locationAbortController = null;

function hideLocationSuggestions() {
    if (locationSuggestionsEl) {
        locationSuggestionsEl.classList.remove('show');
        locationSuggestionsEl.innerHTML = '';
    }
}

function formatPhotonFeature(feature) {
    const p = feature.properties || {};
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const main = street || p.name || p.city || p.postcode || 'Selected Location';
    const subParts = [
        p.city && p.city !== main ? p.city : '',
        p.state || '',
        p.postcode || ''
    ].filter(Boolean);
    const sub = subParts.join(', ');
    const label = sub ? `${main}, ${sub}` : main;

    return {
        main,
        sub,
        label,
        lat: feature.geometry.coordinates[1],
        lon: feature.geometry.coordinates[0]
    };
}

function applySelectedHomeLocation(loc) {
    userHomeLocation = {
        lat: loc.lat,
        lon: loc.lon,
        label: loc.label
    };
    localStorage.setItem('myHomeLocation', JSON.stringify(userHomeLocation));
    if (userLocationInput) userLocationInput.value = loc.label;

    hideLocationSuggestions();
    renderUserHomePin();
    map.flyTo([userHomeLocation.lat, userHomeLocation.lon], 10);

    if (locationPopover) {
        locationPopover.classList.remove('show');
        locationPopover.setAttribute('aria-hidden', 'true');
    }
    showToast("Location pin placed.");
}

function renderLocationSuggestions(items) {
    if (!locationSuggestionsEl) return;
    locationSuggestionsEl.innerHTML = '';

    if (!items || items.length === 0) {
        locationSuggestionsEl.classList.remove('show');
        return;
    }

    items.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'location-suggestion-item';
        btn.setAttribute('role', 'option');
        btn.innerHTML = `
            <span class="location-suggestion-main">${item.main}</span>
            ${item.sub ? `<span class="location-suggestion-sub">${item.sub}</span>` : ''}
        `;
        btn.addEventListener('click', () => applySelectedHomeLocation(item));
        locationSuggestionsEl.appendChild(btn);
    });

    locationSuggestionsEl.classList.add('show');
}

async function fetchAddressSuggestions(query) {
    if (locationAbortController) locationAbortController.abort();
    locationAbortController = new AbortController();

    try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8&lat=39.8&lon=-98.6&lang=en`;
        const res = await fetch(url, { signal: locationAbortController.signal });
        if (!res.ok) return;

        const data = await res.json();
        const usMatches = (data.features || [])
            .filter(f => {
                const code = (f.properties && f.properties.countrycode || '').toUpperCase();
                return code === 'US';
            })
            .slice(0, 5)
            .map(formatPhotonFeature);

        renderLocationSuggestions(usMatches);
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error("Address Autocomplete Error:", err);
        }
    }
}

let hasAutoPromptedLocation = false;
let isRequestingGeolocation = false;

async function reverseGeocodeLabel(lat, lon) {
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`;
        const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
        if (!res.ok) return 'Current Location';

        const data = await res.json();
        const addr = data.address || {};
        const city = addr.city || addr.town || addr.village || addr.hamlet || '';
        const state = addr.state || '';
        const postcode = addr.postcode || '';
        const parts = [city, state, postcode].filter(Boolean);

        return parts.length > 0 ? parts.join(', ') : 'Current Location';
    } catch {
        return 'Current Location';
    }
}

function requestCurrentLocation() {
    if (isRequestingGeolocation) return;

    if (!navigator.geolocation) {
        showToast("Location access is not supported by your browser.");
        return;
    }

    isRequestingGeolocation = true;
    if (userLocationSubmit) {
        userLocationSubmit.disabled = true;
        userLocationSubmit.innerText = "Locating...";
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            const label = await reverseGeocodeLabel(lat, lon);

            applySelectedHomeLocation({ lat, lon, label });

            isRequestingGeolocation = false;
            if (userLocationSubmit) {
                userLocationSubmit.disabled = false;
                userLocationSubmit.innerText = "Set Pin";
            }
        },
        (error) => {
            isRequestingGeolocation = false;
            if (userLocationSubmit) {
                userLocationSubmit.disabled = false;
                userLocationSubmit.innerText = "Set Pin";
            }

            if (error.code === error.PERMISSION_DENIED) {
                showToast("Location permission denied. Type an address or ZIP code instead.");
            } else {
                showToast("Could not detect your location. Try typing your address or ZIP code.");
            }
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
}

function showCurrentLocationOption() {
    if (!locationSuggestionsEl) return;
    locationSuggestionsEl.innerHTML = '';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'location-current-btn';
    btn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M12 2v3"></path>
            <path d="M12 19v3"></path>
            <path d="M2 12h3"></path>
            <path d="M19 12h3"></path>
            <circle cx="12" cy="12" r="7"></circle>
        </svg>
        <span>Use my current location</span>
    `;
    btn.addEventListener('click', () => {
        hideLocationSuggestions();
        requestCurrentLocation();
    });

    locationSuggestionsEl.appendChild(btn);
    locationSuggestionsEl.classList.add('show');
}

if (userLocationInput && locationSuggestionsEl) {
    userLocationInput.addEventListener('click', () => {
        const query = userLocationInput.value.trim();

        if (query.length === 0) {
            showCurrentLocationOption();
        }

        // Automatically trigger the browser's location permission popup on first click when no pin is set
        if (!userHomeLocation && !hasAutoPromptedLocation && query.length === 0) {
            hasAutoPromptedLocation = true;
            requestCurrentLocation();
        }
    });

    userLocationInput.addEventListener('input', () => {
        const query = userLocationInput.value.trim();
        clearTimeout(locationDebounceTimer);

        if (query.length === 0) {
            showCurrentLocationOption();
            return;
        }

        if (query.length < 3) {
            hideLocationSuggestions();
            return;
        }

        locationDebounceTimer = setTimeout(() => {
            fetchAddressSuggestions(query);
        }, 260);
    });

    if (locationSearchForm) {
        locationSearchForm.addEventListener('submit', hideLocationSuggestions);
    }
    if (closeLocationPopoverBtn) {
        closeLocationPopoverBtn.addEventListener('click', hideLocationSuggestions);
    }
    if (clearLocationBtn) {
        clearLocationBtn.addEventListener('click', hideLocationSuggestions);
    }
}

// ==========================================
// --- DRIVE & NONSTOP FLIGHT CALCULATOR ---
// ==========================================
const travelTimeCache = new Map();

function formatTravelDuration(totalMinutes) {
    const mins = Math.max(1, Math.round(totalMinutes));
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours === 0) return `${remMins} min`;
    if (remMins === 0) return `${hours} hr`;
    return `${hours} hr ${remMins} min`;
}

function calibrateUSDrivingMinutes(rawSeconds, distanceMeters) {
    const rawMins = rawSeconds / 60;
    const roadMiles = distanceMeters / 1609.344;

    // Short/local trips are already close to Google Maps
    if (roadMiles <= 40 || rawMins <= 0) {
        return Math.round(rawMins);
    }

    const osrmMph = roadMiles / (rawMins / 60);

    // OSRM's public profile caps many U.S. highways around ~54-58 mph;
    // scale highway routes toward realistic ~65 mph interstate pacing
    if (osrmMph >= 45 && osrmMph < 66) {
        const adjustedMph = Math.min(66, osrmMph * 1.2);
        const adjustedMins = (roadMiles / adjustedMph) * 60 + 10; // +10 min city/campus entry-exit
        return Math.round(Math.min(rawMins, adjustedMins));
    }

    return Math.round(rawMins);
}

async function getDrivingMinutes(homeLat, homeLon, colLat, colLon, airMiles) {
    const cacheKey = `${homeLat.toFixed(4)},${homeLon.toFixed(4)}|${colLat.toFixed(4)},${colLon.toFixed(4)}`;
    if (travelTimeCache.has(cacheKey)) {
        return travelTimeCache.get(cacheKey);
    }

    try {
        const url = `https://router.project-osrm.org/route/v1/driving/${homeLon},${homeLat};${colLon},${colLat}?overview=false`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('OSRM unavailable');

        const data = await res.json();
        if (data.code === 'NoRoute') {
            const noRouteResult = { minutes: null, isEstimate: false };
            travelTimeCache.set(cacheKey, noRouteResult);
            return noRouteResult;
        }

        if (data.code === 'Ok' && data.routes && data.routes[0]) {
            const route = data.routes[0];
            const calibratedMins = calibrateUSDrivingMinutes(route.duration, route.distance);
            const exactResult = {
                minutes: calibratedMins,
                isEstimate: false
            };
            travelTimeCache.set(cacheKey, exactResult);
            return exactResult;
        }
    } catch (err) {
        console.warn("OSRM route lookup failed, using driving estimate:", err);
    }

    // Fallback road estimate (~1.18x straight-line distance at U.S. highway pace)
    const fallbackMph = airMiles > 40 ? 64 : 42;
    const estMinutes = Math.round(((airMiles * 1.18) / fallbackMph) * 60 + 10);
    return { minutes: estMinutes, isEstimate: true };
}

function getNonstopFlightMinutes(airMiles) {
    // Average commercial jet cruise (~500 mph) + 30 min taxi, climb & descent
    return Math.round((airMiles / 500) * 60 + 30);
}

async function renderTravelTimesInto(containerEl, college, isSidePanel) {
    if (!containerEl) return;

    if (!userHomeLocation || !college || !college.Latitude || !college.Longitude) {
        containerEl.innerHTML = '';
        if (isSidePanel) containerEl.classList.remove('has-travel');
        return;
    }

    const colLat = parseFloat(college.Latitude);
    const colLon = parseFloat(college.Longitude);
    if (isNaN(colLat) || isNaN(colLon)) {
        containerEl.innerHTML = '';
        if (isSidePanel) containerEl.classList.remove('has-travel');
        return;
    }

    const requestId = `${college.Name}|${userHomeLocation.lat}|${userHomeLocation.lon}`;
    containerEl.setAttribute('data-travel-req', requestId);

    const airMiles = calculateDistanceMiles(userHomeLocation.lat, userHomeLocation.lon, colLat, colLon);
    const flightMinutes = getNonstopFlightMinutes(airMiles);
    const showFlight = flightMinutes >= 60; // Hide flight if under 1 hour

    const mapsDriveUrl = `https://www.google.com/maps/dir/?api=1&origin=${userHomeLocation.lat},${userHomeLocation.lon}&destination=${colLat},${colLon}&travelmode=driving`;
    const flightDest = [college.City || college.Name, college.State || ''].filter(Boolean).join(' ');
    const googleFlightsUrl = `https://www.google.com/travel/flights?q=${encodeURIComponent(`nonstop flights from ${userHomeLocation.label} to ${flightDest}`)}`;

    const carSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"></path><circle cx="6.5" cy="16.5" r="2.5"></circle><circle cx="16.5" cy="16.5" r="2.5"></circle></svg>`;
    const planeSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"></path></svg>`;

    const flightPillHTML = showFlight
        ? `<a href="${googleFlightsUrl}" target="_blank" rel="noopener noreferrer" class="travel-pill" title="Search nonstop flights on Google Flights">${planeSvg}<span>${formatTravelDuration(flightMinutes)} nonstop</span></a>`
        : '';

    // Show immediate loading state while fetching road drive time
    containerEl.innerHTML = `<span class="travel-loading">Calculating drive...</span>${flightPillHTML}`;
    if (isSidePanel) containerEl.classList.add('has-travel');

    const driveResult = await getDrivingMinutes(userHomeLocation.lat, userHomeLocation.lon, colLat, colLon, airMiles);

    // Ignore stale response if the user clicked a different college before this finished
    if (containerEl.getAttribute('data-travel-req') !== requestId) return;

    const drivePillHTML = driveResult.minutes !== null
        ? `<a href="${mapsDriveUrl}" target="_blank" rel="noopener noreferrer" class="travel-pill" title="Open driving directions in Google Maps">${carSvg}<span>${driveResult.isEstimate ? '~' : ''}${formatTravelDuration(driveResult.minutes)} drive</span></a>`
        : '';

    containerEl.innerHTML = `${drivePillHTML}${flightPillHTML}`;
    if (isSidePanel) {
        containerEl.classList.toggle('has-travel', Boolean(drivePillHTML || flightPillHTML));
    }
}

// ==========================================
// --- MOBILE SYNCED COMPARISON SHEET ---
// ==========================================
function getCollegeRankingsMap(college) {
    const normalized = {};
    Object.keys(college || {}).forEach(k => {
        normalized[k.trim().toLowerCase()] = college[k];
    });

    const sources = [
        { keys: ['us news ranking', 'u.s. news ranking', 'us news'], label: 'US News' },
        { keys: ['wall street journal ranking', 'wsj ranking', 'wall street journal'], label: 'WSJ' },
        { keys: ['linkedin ranking', 'linkedin'], label: 'LinkedIn' },
        { keys: ['niche ranking', 'niche'], label: 'Niche' }
    ];

    const result = {};
    sources.forEach(src => {
        const key = src.keys.find(k =>
            normalized[k] !== undefined &&
            normalized[k] !== null &&
            normalized[k].toString().trim() !== ''
        );
        let val = key ? normalized[key].toString().trim() : '';
        if (val && /^\d+$/.test(val)) val = `#${val}`;
        result[src.label] = val;
    });
    return result;
}

function parseCompareNumber(val) {
    if (val === undefined || val === null) return NaN;
    const match = String(val).replace(/,/g, '').match(/\d+(\.\d+)?/);
    return match ? parseFloat(match[0]) : NaN;
}

function renderMobileCompareSheet(colA, colB) {
    const sheet = document.getElementById('mobile-compare-sheet');
    if (!sheet || !colA || !colB) return;

    const favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    const isFav = (name) => favorites.some(f => (typeof f === 'string' ? f : f.name) === name);

    const icons = {
        pin: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>`,
        award: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"></circle><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"></path></svg>`,
        admissions: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>`,
        campus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>`
    };

    const buildColHeader = (college) => {
        const photo = college['Photo 1'] || college['Image'] || '';
        const city = college['City'] || 'Unknown City';
        const state = college['State'] || 'Unknown State';
        const homeUrl = (college['Home Page'] || '').replace(/"/g, '&quot;');
        const safeName = (college.Name || '').replace(/"/g, '&quot;');
        const fav = isFav(college.Name);

        return `
            <div class="mobile-compare-col-head">
                <div class="mobile-compare-photo-wrap">
                    ${photo ? `<img src="${photo}" alt="${safeName}" class="mobile-compare-img">` : ''}
                    <button class="compare-fav-btn" data-college="${safeName}" onclick="toggleCompareFavorite(this)" aria-label="Toggle Favorite">
                        <svg class="compare-heart-svg" width="15" height="15" viewBox="0 0 24 24" fill="${fav ? '#111111' : 'none'}" stroke="#111111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
                    </button>
                </div>
                <h3 class="mobile-compare-name" data-url="${homeUrl}" onclick="openCollegeHomePage(this)">${college.Name}</h3>
                <p class="mobile-compare-loc">${city}, ${state}</p>
            </div>
        `;
    };

    const buildMetric = (label, leftHTML, rightHTML) => `
        <div class="mobile-compare-metric">
            <div class="mobile-compare-row-label">${label}</div>
            <div class="mobile-compare-row-values">
                <div class="mobile-compare-cell">${leftHTML}</div>
                <div class="mobile-compare-cell">${rightHTML}</div>
            </div>
        </div>
    `;

    const buildBarMetric = (label, rawA, rawB, fixedMax = null) => {
        const numA = parseCompareNumber(rawA);
        const numB = parseCompareNumber(rawB);
        const maxVal = fixedMax || Math.max(isNaN(numA) ? 0 : numA, isNaN(numB) ? 0 : numB, 1);

        const pctA = !isNaN(numA) ? Math.min(100, Math.max(6, Math.round((numA / maxVal) * 100))) : 0;
        const pctB = !isNaN(numB) ? Math.min(100, Math.max(6, Math.round((numB / maxVal) * 100))) : 0;

        const barA = pctA ? `<div class="mc-bar-track"><div class="mc-bar-fill" style="width:${pctA}%"></div></div>` : '';
        const barB = pctB ? `<div class="mc-bar-track"><div class="mc-bar-fill" style="width:${pctB}%"></div></div>` : '';

        return buildMetric(
            label,
            `<span>${rawA || 'N/A'}</span>${barA}`,
            `<span>${rawB || 'N/A'}</span>${barB}`
        );
    };

    const buildChipMetric = (label, rawA, rawB) => buildMetric(
        label,
        `<span class="mc-chip">${rawA || 'N/A'}</span>`,
        `<span class="mc-chip">${rawB || 'N/A'}</span>`
    );

    // 1. From Your Location card (highlights closer college)
    let travelCardHTML = '';
    if (userHomeLocation) {
        const distTextA = getDistanceText(colA).replace('Distance from Home: ', '') || 'N/A';
        const distTextB = getDistanceText(colB).replace('Distance from Home: ', '') || 'N/A';
        const milesA = parseCompareNumber(distTextA);
        const milesB = parseCompareNumber(distTextB);
        const aCloser = !isNaN(milesA) && !isNaN(milesB) && milesA < milesB;
        const bCloser = !isNaN(milesA) && !isNaN(milesB) && milesB < milesA;

        travelCardHTML = `
            <div class="mobile-compare-card">
                <div class="mobile-compare-card-head">${icons.pin}<span>From Your Location</span></div>
                ${buildMetric(
                    'Distance & Travel',
                    `<span class="${aCloser ? 'mc-val-highlight' : ''}">${distTextA}</span><div class="mobile-compare-travel" id="mobile-compare-travel-0"></div>`,
                    `<span class="${bCloser ? 'mc-val-highlight' : ''}">${distTextB}</span><div class="mobile-compare-travel" id="mobile-compare-travel-1"></div>`
                )}
            </div>
        `;
    }

    // 2. Rankings card (highlights higher rank)
    const rankA = getCollegeRankingsMap(colA);
    const rankB = getCollegeRankingsMap(colB);
    const rankingRows = ['US News', 'WSJ', 'LinkedIn', 'Niche']
        .filter(org => rankA[org] || rankB[org])
        .map(org => {
            const rA = rankA[org];
            const rB = rankB[org];
            const nA = parseCompareNumber(rA);
            const nB = parseCompareNumber(rB);
            const aTop = !isNaN(nA) && !isNaN(nB) && nA < nB;
            const bTop = !isNaN(nA) && !isNaN(nB) && nB < nA;

            return buildMetric(
                org,
                rA ? `<span class="mc-rank-pill ${aTop ? 'is-top' : ''}">${rA}</span>` : '—',
                rB ? `<span class="mc-rank-pill ${bTop ? 'is-top' : ''}">${rB}</span>` : '—'
            );
        })
        .join('');

    const rankingsCardHTML = rankingRows
        ? `<div class="mobile-compare-card">
               <div class="mobile-compare-card-head">${icons.award}<span>Rankings</span></div>
               ${rankingRows}
           </div>`
        : '';

    // 3. Admissions & Cost card (visual Acceptance Rate bar + lower Tuition highlight)
    const tuitionA = colA['Tuition'] || 'N/A';
    const tuitionB = colB['Tuition'] || 'N/A';
    const tNumA = parseCompareNumber(tuitionA);
    const tNumB = parseCompareNumber(tuitionB);
    const aCheaper = !isNaN(tNumA) && !isNaN(tNumB) && tNumA < tNumB;
    const bCheaper = !isNaN(tNumA) && !isNaN(tNumB) && tNumB < tNumA;

    const admissionsCardHTML = `
        <div class="mobile-compare-card">
            <div class="mobile-compare-card-head">${icons.admissions}<span>Admissions &amp; Cost</span></div>
            ${buildBarMetric('Acceptance Rate', colA['Acceptance Rate'], colB['Acceptance Rate'], 100)}
            ${buildMetric(
                'Tuition',
                `<span class="${aCheaper ? 'mc-val-highlight' : ''}">${tuitionA}</span>`,
                `<span class="${bCheaper ? 'mc-val-highlight' : ''}">${tuitionB}</span>`
            )}
            ${buildChipMetric('Institution Type', colA['Public or Private'], colB['Public or Private'])}
        </div>
    `;

    // 4. Campus Life card (proportional size bars + crisp category chips)
    const campusCardHTML = `
        <div class="mobile-compare-card">
            <div class="mobile-compare-card-head">${icons.campus}<span>Campus Life</span></div>
            ${buildBarMetric('Total Undergrad Size', colA['Total Undergrade Size'], colB['Total Undergrade Size'])}
            ${buildBarMetric('Freshmen Class Size', colA['Freshmen Class Size'], colB['Freshmen Class Size'])}
            ${buildChipMetric('Campus Setting', colA['Location'], colB['Location'])}
            ${buildMetric('Athletic Division', colA['Division Description'] || 'N/A', colB['Division Description'] || 'N/A')}
            ${buildChipMetric('Gender', colA['Gender'], colB['Gender'])}
            ${buildMetric('PWI / HBCU', `${colA['PWI'] || 'N/A'} / ${colA['HBCU'] || 'N/A'}`, `${colB['PWI'] || 'N/A'} / ${colB['HBCU'] || 'N/A'}`)}
        </div>
    `;

    sheet.innerHTML = `
        <div class="mobile-compare-sticky-header">
            ${buildColHeader(colA)}
            ${buildColHeader(colB)}
        </div>
        <div class="mobile-compare-rows">
            ${travelCardHTML}
            ${rankingsCardHTML}
            ${admissionsCardHTML}
            ${campusCardHTML}
            <div class="mobile-compare-actions">
                <button onclick="removeFromCompare(0, event)" class="compare-remove-btn">Remove Left</button>
                <button onclick="removeFromCompare(1, event)" class="compare-remove-btn">Remove Right</button>
            </div>
        </div>
    `;

    // Populate live drive & nonstop flight badges inside the mobile sheet
    if (userHomeLocation) {
        const mTravel0 = document.getElementById('mobile-compare-travel-0');
        const mTravel1 = document.getElementById('mobile-compare-travel-1');
        if (mTravel0) renderTravelTimesInto(mTravel0, colA, false);
        if (mTravel1) renderTravelTimesInto(mTravel1, colB, false);
    }
}

function updateMobileMapToggleLabel(isPeeking) {
    const btn = document.getElementById('mobile-compare-map-toggle');
    if (btn) {
        const label = isPeeking ? 'Back to Compare' : 'View Map';
        btn.setAttribute('title', label);
        btn.setAttribute('aria-label', label);
    }
}

const mobileCompareMapToggleBtn = document.getElementById('mobile-compare-map-toggle');
if (mobileCompareMapToggleBtn) {
    mobileCompareMapToggleBtn.addEventListener('click', () => {
        const modal = document.getElementById('compare-modal');
        if (!modal) return;

        const isPeeking = modal.classList.toggle('map-peek');
        updateMobileMapToggleLabel(isPeeking);

        if (isPeeking && Array.isArray(collegesToCompare) && collegesToCompare.length > 0) {
            setTimeout(() => {
                highlightComparePins(collegesToCompare);
            }, 60);
        }
    });
}

// ==========================================
// --- AUTO HAMBURGER WHEN NAV GETS TIGHT ---
// ==========================================
function updateSuperNavLayout() {
    const superNav = document.getElementById('super-nav');
    const logoTitle = document.getElementById('logo-title');
    const navLinks = document.getElementById('super-nav-links');
    if (!superNav || !logoTitle || !navLinks) return;

    // Phones (850px and below) already use the built-in mobile hamburger layout
    if (window.innerWidth <= 850) {
        superNav.classList.remove('nav-compact');
        return;
    }

    const wasOpen = navLinks.classList.contains('open');
    superNav.classList.remove('nav-compact');
    navLinks.classList.remove('open');

    const navStyle = window.getComputedStyle(superNav);
    const horizontalPadding =
        (parseFloat(navStyle.paddingLeft) || 0) +
        (parseFloat(navStyle.paddingRight) || 0);
    const availableWidth = superNav.clientWidth - horizontalPadding;
    const minGap = 32; // Minimum space before collapsing to hamburger

    const neededWidth = logoTitle.scrollWidth + navLinks.scrollWidth + minGap;
    const shouldCollapse = neededWidth > availableWidth;

    superNav.classList.toggle('nav-compact', shouldCollapse);
    if (shouldCollapse && wasOpen) {
        navLinks.classList.add('open');
    }
}

updateSuperNavLayout();
window.addEventListener('resize', updateSuperNavLayout);
if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateSuperNavLayout);
}

// ==========================================
// --- MOBILE OVERLAY & ROTATION ERGONOMICS ---
// ==========================================
function syncMobileOverlayState() {
    const sidePanelEl = document.getElementById('side-panel');
    const favPanelEl = document.getElementById('favorites-panel');
    const filterPanelEl = document.getElementById('filter-panel');

    const isSideOpen = Boolean(sidePanelEl && sidePanelEl.classList.contains('open'));
    const isFavOpen = Boolean(favPanelEl && favPanelEl.classList.contains('open'));
    const isFilterOpen = Boolean(filterPanelEl && filterPanelEl.classList.contains('open'));

    const anyPanelOpen = isSideOpen || isFavOpen || isFilterOpen;
    const blockingPanelOpen = isFavOpen || isFilterOpen;

    document.body.classList.toggle('mobile-panel-open', anyPanelOpen);
    document.body.classList.toggle('mobile-blocking-panel-open', blockingPanelOpen);

    // Close the History popup automatically if a full-screen panel opens on phones
    if (anyPanelOpen && window.innerWidth <= 850) {
        const histPanel = document.getElementById('history-panel');
        if (histPanel) histPanel.classList.remove('show');
    }
}

const mobileOverlayObserver = new MutationObserver(syncMobileOverlayState);
['side-panel', 'favorites-panel', 'filter-panel'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        mobileOverlayObserver.observe(el, {
            attributes: true,
            attributeFilter: ['class']
        });
    }
});
syncMobileOverlayState();

// Keep Leaflet tiles and compare pins properly framed after rotating a phone
let orientationResizeTimer = null;
function handleViewportRotation() {
    clearTimeout(orientationResizeTimer);
    orientationResizeTimer = setTimeout(() => {
        if (typeof map !== 'undefined' && map) {
            map.invalidateSize();
        }
        syncMobileOverlayState();
    }, 180);
}

window.addEventListener('orientationchange', handleViewportRotation);
window.addEventListener('resize', handleViewportRotation);

// ==========================================
// --- ACTIVE FILTER BAR & QUICK CLEAR ---
// ==========================================
function updateActiveFilterIndicators(activeCount, matchCount) {
    const badge = document.getElementById('filter-count-badge');
    const bar = document.getElementById('active-filter-bar');
    const summary = document.getElementById('active-filter-summary');

    if (badge) {
        badge.innerText = String(activeCount);
        badge.classList.toggle('hidden', activeCount === 0);
    }

    if (bar && summary) {
        if (activeCount > 0) {
            const filterWord = activeCount === 1 ? 'filter' : 'filters';
            const collegeWord = matchCount === 1 ? 'college' : 'colleges';
            summary.innerText = `${activeCount} active ${filterWord} • ${matchCount} ${collegeWord}`;
            bar.classList.remove('hidden');
        } else {
            bar.classList.add('hidden');
        }
    }
}

const quickClearFiltersBtn = document.getElementById('quick-clear-filters-btn');
if (quickClearFiltersBtn) {
    quickClearFiltersBtn.addEventListener('click', () => {
        const favOnlyCb = document.getElementById('favorites-only-checkbox');
        if (favOnlyCb && favOnlyCb.checked) {
            favOnlyCb.checked = false;
        }
        const resetAllBtn = document.getElementById('reset-all-filters-btn');
        if (resetAllBtn) {
            resetAllBtn.click();
        } else {
            applyFilters();
        }
    });
}

// ==========================================
// --- KEYBOARD (ESC) & ARIA-EXPANDED SYNC ---
// ==========================================
function syncAriaExpandedStates() {
    const pairs = [
        ['state-dropdown-btn', 'state-dropdown-content', 'show'],
        ['setting-dropdown-btn', 'setting-dropdown-content', 'show'],
        ['size-dropdown-btn', 'size-dropdown-content', 'show'],
        ['aid-dropdown-btn', 'aid-dropdown-content', 'show'],
        ['acceptance-dropdown-btn', 'acceptance-dropdown-content', 'show'],
        ['type-dropdown-btn', 'type-dropdown-content', 'show'],
        ['nav-location-btn', 'location-popover', 'show'],
        ['mobile-nav-toggle', 'super-nav-links', 'open'],
        ['mobile-filter-toggle', 'filter-panel', 'open'],
        ['history-toggle-btn', 'history-panel', 'show'],
        ['nav-favorites-btn', 'favorites-panel', 'open']
    ];

    pairs.forEach(([btnId, targetId, activeClass]) => {
        const btn = document.getElementById(btnId);
        const target = document.getElementById(targetId);
        if (btn && target) {
            btn.setAttribute('aria-expanded', String(target.classList.contains(activeClass)));
        }
    });
}

const ariaObserver = new MutationObserver(syncAriaExpandedStates);
[
    'state-dropdown-content',
    'setting-dropdown-content',
    'size-dropdown-content',
    'aid-dropdown-content',
    'acceptance-dropdown-content',
    'type-dropdown-content',
    'location-popover',
    'super-nav-links',
    'filter-panel',
    'history-panel',
    'favorites-panel'
].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        ariaObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
    }
});
syncAriaExpandedStates();

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;

    // 1. Report modal
    const reportEl = document.getElementById('report-modal');
    if (reportEl && reportEl.style.display === 'flex') {
        reportEl.style.display = 'none';
        return;
    }

    // 2. Location popover
    const locPopover = document.getElementById('location-popover');
    if (locPopover && locPopover.classList.contains('show')) {
        locPopover.classList.remove('show');
        locPopover.setAttribute('aria-hidden', 'true');
        if (typeof hideLocationSuggestions === 'function') hideLocationSuggestions();
        return;
    }

    // 3. Search suggestions
    const searchSugg = document.getElementById('search-suggestions');
    if (searchSugg && searchSugg.classList.contains('show')) {
        if (typeof hideSearchSuggestions === 'function') hideSearchSuggestions();
        return;
    }

    // 4. Any open desktop filter dropdown
    const openDropdown = document.querySelector('.dropdown-content.show');
    if (openDropdown) {
        if (typeof closeAllDropdowns === 'function') closeAllDropdowns();
        return;
    }

    // 5. Hamburger nav menu
    const navLinksEl = document.getElementById('super-nav-links');
    if (navLinksEl && navLinksEl.classList.contains('open')) {
        navLinksEl.classList.remove('open');
        return;
    }

    // 6. Recent History popup
    const histEl = document.getElementById('history-panel');
    if (histEl && histEl.classList.contains('show')) {
        histEl.classList.remove('show');
        return;
    }

    // 7. Filter panel
    const filtEl = document.getElementById('filter-panel');
    if (filtEl && filtEl.classList.contains('open')) {
        filtEl.classList.remove('open');
        return;
    }

    // 8. Favorites panel
    const favEl = document.getElementById('favorites-panel');
    if (favEl && favEl.classList.contains('open')) {
        favEl.classList.remove('open');
        return;
    }

    // 9. College side panel
    const sideEl = document.getElementById('side-panel');
    if (sideEl && sideEl.classList.contains('open')) {
        const closeBtn = document.getElementById('close-panel');
        if (closeBtn) closeBtn.click();
        return;
    }

    // 10. Compare modal (exit map-peek first on phones, otherwise close)
    const compEl = document.getElementById('compare-modal');
    if (compEl && compEl.classList.contains('show')) {
        if (compEl.classList.contains('map-peek')) {
            compEl.classList.remove('map-peek');
            if (typeof updateMobileMapToggleLabel === 'function') updateMobileMapToggleLabel(false);
        } else {
            const closeComp = document.getElementById('close-compare-btn');
            if (closeComp) closeComp.click();
        }
    }
});

// ==========================================
// --- SHAREABLE FAVORITES LINK ---
// ==========================================
const shareFavoritesBtn = document.getElementById('share-favorites-btn');
if (shareFavoritesBtn) {
    shareFavoritesBtn.addEventListener('click', () => {
        const favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
        if (favorites.length === 0) {
            showToast("Add colleges to your favorites before sharing.");
            return;
        }

        const tiers = { reach: [], target: [], safety: [] };
        favorites.forEach(fav => {
            const name = typeof fav === 'string' ? fav : fav.name;
            const cat = (typeof fav === 'string' ? 'target' : (fav.category || 'target')).toLowerCase();
            if (name && tiers[cat]) tiers[cat].push(name);
        });

        const url = new URL(window.location.href);
        url.searchParams.delete('r');
        url.searchParams.delete('t');
        url.searchParams.delete('s');
        if (tiers.reach.length) url.searchParams.set('r', tiers.reach.join('|'));
        if (tiers.target.length) url.searchParams.set('t', tiers.target.join('|'));
        if (tiers.safety.length) url.searchParams.set('s', tiers.safety.join('|'));

        const shareUrl = url.toString();
        navigator.clipboard.writeText(shareUrl).then(() => {
            showToast("Shareable favorites link copied.");
        }).catch(() => {
            showToast("Could not copy link automatically.");
        });
    });
}

function importSharedFavoritesFromURL() {
    const params = new URLSearchParams(window.location.search);
    const paramMap = [
        ['r', 'reach'],
        ['t', 'target'],
        ['s', 'safety']
    ];

    const incoming = [];
    paramMap.forEach(([key, category]) => {
        const raw = params.get(key);
        if (!raw) return;
        raw.split('|').forEach(name => {
            const trimmed = name.trim();
            if (trimmed && allColleges.some(c => c.Name === trimmed)) {
                incoming.push({ name: trimmed, category });
            }
        });
    });

    if (incoming.length === 0) return;

    const existing = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    const existingNames = new Set(existing.map(f => (typeof f === 'string' ? f : f.name)));
    let addedCount = 0;

    incoming.forEach(item => {
        if (!existingNames.has(item.name)) {
            existing.push(item);
            existingNames.add(item.name);
            addedCount++;
        }
    });

    localStorage.setItem('myFavoriteColleges', JSON.stringify(existing));

    // Clean the query parameters so refreshing doesn't re-trigger the import
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('r');
    cleanUrl.searchParams.delete('t');
    cleanUrl.searchParams.delete('s');
    window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.hash);

    if (typeof renderFavoritesList === 'function') renderFavoritesList();
    const favPanel = document.getElementById('favorites-panel');
    if (favPanel) favPanel.classList.add('open');

    if (addedCount > 0) {
        showToast(`Loaded ${addedCount} shared ${addedCount === 1 ? 'college' : 'colleges'} into Favorites.`);
    } else {
        showToast("All shared colleges are already in your Favorites.");
    }
}