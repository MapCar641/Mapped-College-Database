// 1. Tell PapaParse to read the shopping.csv file
Papa.parse("shopping.csv", {
    download: true,
    header: true, // Reads the top row as column names
    complete: function(results) {
        renderDormProducts(results.data);
    }
});

// 2. The function that builds the tiles
function renderDormProducts(products) {
    const grid = document.getElementById('dorm-grid');
    
    products.forEach(product => {
        // Skip empty rows at the bottom of the spreadsheet
        if (!product.Product || product.Product.trim() === "") return;

        // Group the 3 image columns into an array, ignoring any blanks
        let images = [product.image1, product.image2, product.image3].filter(img => img && img.trim() !== '');
        
        // If they didn't provide any images, give a placeholder
        if (images.length === 0) {
            images = ["https://via.placeholder.com/300x300?text=No+Photo"];
        }

        let currentIndex = 0; // Starts on the first picture

        // Create the tile element
        let tile = document.createElement('div');
        tile.className = 'dorm-tile';

        // Build the inner HTML of the card
        tile.innerHTML = `
            <div class="carousel-container">
                <button class="carousel-arrow left-arrow">&#10094;</button> <img src="${images[0]}" class="carousel-img" alt="${product.Product}">
                <button class="carousel-arrow right-arrow">&#10095;</button> </div>
            <div class="product-info">
                <div class="product-details">
                    <h4>${product.Product}</h4>
                    <p>${product.Price}</p>
                </div>
                <a href="${product.link}" target="_blank" class="purchase-btn">Purchase</a>
            </div>
        `;

        // 3. Carousel Logic for this specific tile
        const imgElement = tile.querySelector('.carousel-img');
        const leftBtn = tile.querySelector('.left-arrow');
        const rightBtn = tile.querySelector('.right-arrow');

        // NEW: Make the image open the purchase link in a new tab!
        imgElement.addEventListener('click', () => {
            window.open(product.link, '_blank');
        });

        // Hide the arrows if there is only 1 picture for this product!
        if (images.length <= 1) {
            leftBtn.style.display = 'none';
            rightBtn.style.display = 'none';
        }

        // Click Left
        leftBtn.addEventListener('click', () => {
            currentIndex = (currentIndex > 0) ? currentIndex - 1 : images.length - 1;
            imgElement.src = images[currentIndex];
        });

        // Click Right
        rightBtn.addEventListener('click', () => {
            currentIndex = (currentIndex < images.length - 1) ? currentIndex + 1 : 0;
            imgElement.src = images[currentIndex];
        });

        // Add the finished tile to the page
        grid.appendChild(tile);
    });
}