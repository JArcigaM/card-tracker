const csvInput = document.getElementById("csvInput");
const searchInput = document.getElementById("searchInput");

// When the file input changes (i.e., when a user selects a CSV file), parse the CSV and add cards to showCards function
csvInput.addEventListener("change", function (event) {
    const file = event.target.files[0];
    if (!file) return;
    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function (results) {
            localStorage.setItem("cards", JSON.stringify(results.data));
            showCards(results.data);
        }
    });
});

// Shows each card from the CSV as its own div inside #cardList
function showCards(cards) {
    const cardList = document.getElementById("cardList");
    cardList.innerHTML = "";

    cards.forEach(function (card) {
        const item = document.createElement("div");
        item.textContent = card.Name + " - " + card["Set name"] + " (x" + card.Quantity + ")" + " - " + card.Rarity;
        cardList.appendChild(item);
    });
}

// Search functionality that filters the displayed cards based on the search input
searchInput.addEventListener("input", function () {
    const searchTerm = searchInput.value.toLowerCase();
    const cardList = document.getElementById("cardList");
    const cardItems = cardList.querySelectorAll("div");

    cardItems.forEach(function (cardDiv) {
        const cardText = cardDiv.textContent.toLowerCase();
        if (cardText.includes(searchTerm)) {
            cardDiv.style.display = "";
        } else {
            cardDiv.style.display = "none";
        }  
    });
});

// On page load, check if there are saved cards in localStorage and display them
const savedCards = localStorage.getItem("cards");
if (savedCards !== null) {
    showCards(JSON.parse(savedCards));
}