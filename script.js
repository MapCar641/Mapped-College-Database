// 1. Create a global variable to store the spreadsheet data
let allColleges = [];
let slideInterval; // Keeps track of the slideshow timer
let currentPhotos = []; // Stores the current college's photos
let currentPhotoIndex = 0; // Tracks which photo number we are on
// 1. Check screen width to dynamically set the perfect view for Phones vs Laptops
let screenWidth = window.innerWidth;
let startZoom = screenWidth <= 1150 ? 3 : 4; // Uses a half-zoom on phones so it isn't too tiny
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
    complete: function(results) {
        // Save the parsed data to our global variable
        allColleges = results.data;
        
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

        drawPins(allColleges);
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
    alert("College not found. Try checking your spelling!");
});

// 6. Listen for clicks on the Search Reset button (✖)
document.getElementById('reset-search-btn').addEventListener('click', function() {
    // Clear the text out of the search box
    document.getElementById('college-search').value = '';
    
    // Zoom the map back out to view the whole US
    map.flyTo([37.8, -96.0], 4);
    
    // Close the side panel
    document.getElementById('side-panel').classList.remove('open');
    
    // Turn the active marker back to blue
    if (activeMarker) {
        activeMarker.setIcon(defaultIcon);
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
        else alert("Sorry, no website available for this college.");
    };
    
    let city = college['City'] || 'Unknown City';
    let state = college['State'] || 'Unknown State';
    document.getElementById('panel-location').innerText = `${city}, ${state}`;

    // 2. Populate Info & Inject Buttons
    document.getElementById('panel-info').innerHTML = `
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
        
        <button id="open-report-btn" style="display:block; width: 100%; margin-top: 25px; padding: 12px; background: #dde7dd; color: #5C4033; border-radius: 12px; font-weight: 700; font-size: 14px; border: none; cursor: pointer; text-align: center;">
            Report an Issue
        </button>

        <button id="add-to-compare-btn" style="width:100%; margin-top:15px; padding:12px; background:#6a8f6b; color:white; border-radius:12px; border:none; font-weight:bold; cursor:pointer; box-shadow: 0 4px 12px rgba(106, 143, 107, 0.3); transition: transform 0.2s;">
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
    if (activeMarker) { activeMarker.setIcon(defaultIcon); }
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
            activeMarker.setIcon(defaultIcon);
            activeMarker = null; 
        }

        // --- NEW: REOPEN FAVORITES ---
        if (window.returnToFavorites) {
            document.getElementById('favorites-panel').classList.add('open');
            window.returnToFavorites = false; 
        }
    };
}

// Listen for clicks on the Close Button (✖)
document.getElementById('close-panel').addEventListener('click', function() {
    document.getElementById('side-panel').classList.remove('open');
    clearInterval(slideInterval); 
    
    // Turn the active marker back to blue when the panel closes
    if (activeMarker) {
        activeMarker.setIcon(defaultIcon);
        activeMarker = null; // Clear the tracker
    }

    // --- NEW: REOPEN FAVORITES ---
    // If our memory says we came from the favorites panel, pop it back open!
    if (window.returnToFavorites) {
        document.getElementById('favorites-panel').classList.add('open');
        window.returnToFavorites = false; // Wipe the memory clean
    }
});

// --- NEW FILTER LOGIC ---

// Function to draw pins based on a specific list of colleges
function drawPins(collegesToDraw) {
    markerGroup.clearLayers(); // Erase all current pins on the map

    // Check if the side panel is currently open so we can keep the selected pin green while filtering
    let openCollegeName = document.getElementById('panel-title').innerText;
    let isPanelOpen = document.getElementById('side-panel').classList.contains('open');

    for (let i = 0; i < collegesToDraw.length; i++) {
        let college = collegesToDraw[i];

        if (college.Latitude && college.Longitude) {
            
            // Decide if this specific marker should be drawn as blue or green
            let iconToUse = defaultIcon;
            if (isPanelOpen && college.Name === openCollegeName) {
                iconToUse = selectedIcon;
            }

            // Create the marker with our custom icon
            let marker = L.marker([college.Latitude, college.Longitude], { icon: iconToUse });
            
            // LINKING TRICK: Attach the physical marker to the college data so the search bar can find it!
            college.marker = marker;
            
            // If this is the currently open college, update our tracker
            if (isPanelOpen && college.Name === openCollegeName) {
                activeMarker = marker;
            }

            // Listen for a click to open the side panel
            marker.on('click', function() {
                openPanel(college);
            });

            markerGroup.addLayer(marker);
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
// --- UPGRADED FAVORITES & DRAG/DROP LOGIC ---

let draggedCard = null; // Keeps track of what is being dragged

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
    
    // THE FIX: Instantly redraw the favorites list in the background so it's perfectly live!
    if (typeof renderFavoritesList === 'function') {
        renderFavoritesList();
    }
});

// 2. Check if the currently open college is a favorite
function checkFavoriteStatus() {
    if (!currentlyOpenCollege) return;
    let favorites = JSON.parse(localStorage.getItem('myFavoriteColleges')) || [];
    let heartIcon = document.getElementById('panel-heart-icon');
    
    let isFav = favorites.some(fav => fav.name === currentlyOpenCollege.Name);
    
    if (isFav) {
        heartIcon.innerText = "♥";
        heartIcon.style.color = "#111111"; /* THE FIX: Solid Black Fill */
    } else {
        heartIcon.innerText = "♡";
        heartIcon.style.color = "#111111"; /* THE FIX: Solid Black Outline */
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

// 5. Build the Picture Cards AND Setup Drag/Drop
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
            card.setAttribute('draggable', 'true'); 
            card.setAttribute('data-name', collegeName); 
            
            card.innerHTML = `
                <img src="${photoUrl}" alt="${collegeName}">
                <div class="fav-card-info">
                    <h3>${collegeName}</h3>
                    <p>${city}, ${state}</p>
                </div>
            `;
            
            card.addEventListener('dragstart', function() {
                draggedCard = card;
                setTimeout(() => card.classList.add('dragging'), 0);
            });
            
            card.addEventListener('dragend', function() {
                card.classList.remove('dragging');
                draggedCard = null;
            });
            
            // If clicked (not dragged), fly to map
            card.addEventListener('click', function() {
                // Prevent map flyTo if the user was just dragging it
                if (!card.classList.contains('dragging')) {
                    map.flyTo([collegeData.Latitude, collegeData.Longitude], 15);
                    openPanel(collegeData);
                }
            });
            
            let targetZone = document.querySelector(`#zone-${category} .zone-content`);
            if (targetZone) targetZone.appendChild(card);
        }
    });

    setupDropZones();
}

// 6. Calculates which card your mouse is currently hovering over
function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.fav-card:not(.dragging)')];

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

// 7. Logic for the Drop Zones (DYNAMIC SORTING)
function setupDropZones() {
    const zones = document.querySelectorAll('.category-zone');
    
    zones.forEach(zone => {
        const zoneContent = zone.querySelector('.zone-content');

        zone.addEventListener('dragover', e => {
            e.preventDefault(); 
            zone.classList.add('drag-over');

            const afterElement = getDragAfterElement(zoneContent, e.clientY);
            
            if (afterElement == null) {
                zoneContent.appendChild(draggedCard); 
            } else {
                zoneContent.insertBefore(draggedCard, afterElement); 
            }
        });
        
        zone.addEventListener('dragleave', () => {
            zone.classList.remove('drag-over');
        });
        
        zone.addEventListener('drop', e => {
            e.preventDefault();
            zone.classList.remove('drag-over');
            
            if (draggedCard) {
                saveNewFavoritesOrder();
            }
        });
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
}

// --- EMAIL POPUP LOGIC ---
const emailPopup = document.getElementById('email-popup');
const closePopupBtn = document.getElementById('close-email-popup');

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
            alert("Error: The tile-view-panel is missing from your HTML file!");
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
                    renderTileView(allColleges);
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
    grid.innerHTML = ""; // Clear old tiles
    
    collegesToRender.forEach(college => {
        let tile = document.createElement('div');
        tile.className = "college-tile";
        
        let photoUrl = college['Photo 1'] || "https://via.placeholder.com/300x200?text=No+Photo";
        let city = college.City || "City";
        let state = college.State || "State";
        let acceptance = college['Acceptance Rate'] || "N/A";
        let type = college['Public or Private'] || "N/A";
        
        tile.innerHTML = `
            <img src="${photoUrl}" alt="${college.Name}">
            <div class="college-tile-info">
                <div>
                    <h3>${college.Name}</h3>
                    <h4>${city}, ${state}</h4>
                </div>
                <p>Acceptance: ${acceptance} • ${type}</p>
            </div>
        `;
        
        // Connect the tile directly to your existing side-panel logic!
        tile.addEventListener('click', function() {
            openPanel(college);
            // Optional: You can add logic here to jump the map to this college 
            // behind the scenes: map.flyTo([college.Latitude, college.Longitude], 15);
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
                alert("Your favorites list is empty!");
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
            alert("Oops! Something went wrong while copying. Please try clearing your browser cache.");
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

function addToCompare(college) {
    // 1. Check if it's already selected (Do nothing silently)
    if (collegesToCompare.some(c => c.Name === college.Name)) return;

    // 2. Add it to the list
    if (collegesToCompare.length < 2) {
        collegesToCompare.push(college);
    } else {
        // If there are already 2, swap out the second one automatically!
        collegesToCompare[1] = college;
    }

    // 3. Slide up and update the Tray!
    updateCompareTrayUI();
}

function updateCompareTrayUI() {
    let tray = document.getElementById('compare-tray');
    if (!tray) return;

    // Show tray if at least 1 college is selected
    if (collegesToCompare.length > 0) {
        tray.classList.add('show-tray');
    } else {
        tray.classList.remove('show-tray');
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
                <button class="slot-remove-btn" onclick="removeFromCompare(${i}, event)">✖</button>
                <img src="${photoUrl}" class="slot-img" alt="photo">
                <div class="slot-name">${college.Name}</div>
            `;
        } else {
            slot.className = "compare-slot";
            slot.innerHTML = `<span class="empty-plus">+</span>`;
        }
    }

    // Light up the Compare button when 2 are selected
    let runBtn = document.getElementById('run-compare-btn');
    if (runBtn) {
        if (collegesToCompare.length === 2) {
            runBtn.disabled = false;
            runBtn.innerText = "Compare Now";
        } else {
            runBtn.disabled = true;
            runBtn.innerText = "Select 1 More";
        }
    }
}

// Master Remove Function (Works from Tray AND Modal)
window.removeFromCompare = function(index, event) {
    if(event) event.stopPropagation(); // Stops accidental clicks
    
    collegesToCompare.splice(index, 1); // Delete that college
    updateCompareTrayUI(); // Update the squares
    
    // Close the big modal if they remove one while looking at it
    let modal = document.getElementById('compare-modal');
    if (modal && modal.classList.contains('show')) {
        modal.classList.remove('show');
    }
};

// Open the Big Comparison Modal when "Compare Now" is clicked
document.getElementById('run-compare-btn').addEventListener('click', () => {
    if (collegesToCompare.length === 2) {
        renderCompareModal();
    }
});

function renderCompareModal() {
    let modal = document.getElementById('compare-modal');
    let block1 = document.getElementById('compare-block-1');
    let block2 = document.getElementById('compare-block-2');

    block1.innerHTML = generateCompareHTML(collegesToCompare[0], 0);
    block2.innerHTML = generateCompareHTML(collegesToCompare[1], 1);

    modal.classList.add('show');
}

function generateCompareHTML(college, index) {
    if (!college) return `<div class="empty-compare">Waiting for college...</div>`;
    let photoUrl = college['Photo 1'] || "https://via.placeholder.com/600x250?text=No+Photo";
    
    return `
        <img src="${photoUrl}" alt="${college.Name}">
        <div class="compare-info">
            <h3>${college.Name}</h3>
            <p class="compare-loc">${college.City || ''}, ${college.State || ''}</p>
            
            <b>Acceptance Rate:</b> ${college['Acceptance Rate'] || 'N/A'}<br>
            <b>Tuition:</b> ${college['Tuition'] || 'N/A'}<br>
            <b>Undergrad Size:</b> ${college['Total Undergrade Size'] || 'N/A'}<br>
            <b>Institution Type:</b> ${college['Public or Private'] || 'N/A'}<br>
            <b>Campus Setting:</b> ${college['Location'] || 'N/A'}<br>
            <b>Athletics:</b> ${college['Division Description'] || 'N/A'}<br>
            <b>HBCU:</b> ${college['HBCU'] || 'N/A'}<br>
            <b>PWI:</b> ${college['PWI'] || 'N/A'}<br>
            
            <button onclick="removeFromCompare(${index}, event)" style="width:100%; margin-top:20px; padding:12px; border-radius:12px; background:#ffebee; color:#d32f2f; border:none; font-weight:bold; cursor:pointer;">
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
            alert("No colleges match your current filters. Clear your filters to discover more!");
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