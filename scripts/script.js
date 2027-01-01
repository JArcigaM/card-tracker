const csvInput = document.getElementById("csvInput");
const searchInput = document.getElementById("searchInput");
const errorMessage = document.getElementById("errorMessage");
const cardImage = document.getElementById("cardImage");
const cardImageBack = document.getElementById("cardImageBack");
const loadButton = document.getElementById("loadButton");
const closeUp = document.getElementById("closeUp");
const filterSelect = document.getElementById("filterSelect");
const colorSelect = document.getElementById("colorSelect");
const cmcSelect = document.getElementById("cmcSelect");
const binderSelect = document.getElementById("binderSelect");
const raritySelect = document.getElementById("raritySelect");

searchInput.addEventListener("input", applyFilters);
filterSelect.addEventListener("change", applyFilters);
colorSelect.addEventListener("change", applyFilters);
cmcSelect.addEventListener("change", applyFilters);
binderSelect.addEventListener("change", applyFilters);
raritySelect.addEventListener("change", applyFilters);
const batchSize = 75;

// When the file input changes (i.e., when a user selects a CSV file), parse the CSV and add cards to showCards function
csvInput.addEventListener("change", function (event) {
    const file = event.target.files[0];
    if (!file) return;
    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function (results) {
            const columns = results.meta.fields;                                       // Get the list of column names PapaParse found
            const requiredColumns = ["Name", "Set name", "Quantity", "Rarity","Scryfall ID"];
            clearError();

            if (results.data.length < 1) {                                             // Check that there's at least one card row
                showError("That file has no cards in it");                   // If there isn't enough cards then display error message
                return;``
            }                                            
            for (let column of requiredColumns){                                       // Check that every required column is in that list
                if (!columns.includes(column)) {                    
                    showError("Could not find header: " + column);            // If incorrect headers display error message
                    return; 
                } 
            }
            const csvRows = results.data.map(card => ({
                "Name": card.Name,
                "Set name": card["Set name"],
                "Quantity": card.Quantity,
                "Rarity": card.Rarity,
                "Scryfall ID": card["Scryfall ID"],
                "Binder Name": card["Binder Name"]
            }));
            try {
                localStorage.setItem("cards", JSON.stringify(csvRows));               //If everything passed: Save to local storage, show the cards
            } catch (error) {
                showError("Your collection is too big to save in this browser");
                console.log(error);
                return;
            }
            buildBinderOptions(csvRows); // Fills the binder filter
            applyFilters();
            
        } 
    });
});

// Shows each card from the inputed as its own Li inside #cardList
function showCards(cards) {
    const cardList = document.getElementById("cardList"); //HTML Element that the card display will be added onto
    cardList.innerHTML = ""; // Clears previous displayed list
    const savedCards = getSavedCards(); // Scryfall info, looked up by ID (object)


    cards.forEach(function (card) { // Goes through every card in the cardlist that was submitted.
        const cardLi = document.createElement("li"); // A List element for the current card
        cardLi.className = "card"; // Adds a class name to the element for CSS purposes
        const cardImgFront = document.createElement("img"); // A Image element to display the cards face
        const savedCard = savedCards[card["Scryfall ID"]]; // Looks up the current cards, scryfall data from the save cards local storage.
        const cardDescription = document.createElement("p"); // A paragraph element for adding a cards name

        // If the card was found in the local storage, save its details like image links for front/back, name, and quanity.
        if (savedCard){
            cardImgFront.loading = "lazy";  
            cardImgFront.src = savedCard.imageFront; // Adds the saved image link to the front image elements source
            cardImgFront.alt = card.Name; // If the image doens't load, it lists its name instead.
            cardLi.appendChild(cardImgFront); // Adds the image to the cards Li element

            // If a card is double sided, saved the cards second image as well. 
            if(savedCard.imageBack){ 
                const cardImgBack = document.createElement("img"); 
                cardImgBack.loading = "lazy";
                cardImgBack.src = savedCard.imageBack;
                cardImgBack.alt = card.Name;
                cardLi.appendChild(cardImgBack);
            }
        }
        cardList.appendChild(cardLi); // Adds the current card to the list as a new line
        cardDescription.textContent = card.Name + " - " + card["Set name"] + " (x" + card.Quantity + ")" + " - Binder: " + card["Binder Name"];
        cardLi.appendChild(cardDescription); // Adds the cards description into the cards Li

        // Adds a on click function, that allows you to view the image/s closer
        cardLi.onclick = function() {
            // If the card has no saved data, load the cards data into storage from Scryfall.
            if (!savedCard) {
                showError("Click Load Card Data to see images");
                return;
            }
            clearError();
            showCardImage(savedCard); // Displays the card as a dialogue pop up.
        };
    });
}

// When the type dropdown changes, show only the cards of that type
function applyFilters() {
    const searchTerm = searchInput.value.toLowerCase();
    const filterType = filterSelect.value; // the chosen option, like "Creature"
    const colorType = colorSelect.value; // the chosen color to filter by like "U" for blue
    const filterMana = cmcSelect.value; // The cards CMC or Converted Mana Cost
    const binderName = binderSelect.value;
    const rarity = raritySelect.value;
    const csvRows = JSON.parse(localStorage.getItem("cards")); // the cards I own (array)
    const savedCards = getSavedCards();  // Scryfall info, looked up by ID (object)

    // Nothing imported yet, so there's nothing to filter
    if (csvRows === null) return;

    // Go through each card I own: true keeps it, false drops it
    const filteredRows = csvRows.filter(function (card) {
        if(!card.Name.toLowerCase().includes(searchTerm)) return false;
        if(binderName !== "All" && card["Binder Name"] !== binderName) return false;
        if(filterType === "All" && colorType === "All" && filterMana === "All" && rarity === "All") return true;

        const savedCard = savedCards[card["Scryfall ID"]]; // this card's Scryfall info
        if (!savedCard) return false; // no info, so we don't know its type

        // Drop the card if a type is picked and it doesn't match
        if (filterType !== "All" && !savedCard.type.includes(filterType)) return false;
        
        // Drop the card if a color is picked and it doesn't match
        if (colorType !== "All" && !savedCard.colors.includes(colorType)) return false;


        if (rarity !== "All" && card.Rarity !== rarity) return false;

        // If the mana filter isn't set to All then convert its value to a number.
        if(filterMana !== "All"){
            const mana = Number(filterMana);
            if (mana === 7 && savedCard.cmc < 7) return false; //Checks for the 7 or more value then removes anything under 7 cost.
            if (mana < 7 && mana !== savedCard.cmc) return false; // Removes any card that isn't the exact CMC
            if (savedCard.cmc === 0 && savedCard.type.includes("Land")) return false; // Removes lands when searching by 0 cost
        }
        // Card passed every check, so keep it
        return true;
    });
    // Redraw the page with only the cards we kept
    showCards(filteredRows);
}

// Allows the user to click on the name of a card to display it's image pulled from Scryfall's API
function showCardImage(savedCard) {
    cardImage.src = savedCard.imageFront.replace("/small/", "/normal/");
    cardImage.alt = savedCard.name;
    cardImageBack.hidden = true;
    if(savedCard.imageBack){
        cardImageBack.src = savedCard.imageBack.replace("/small/", "/normal/");
        cardImageBack.alt = savedCard.name;
        cardImageBack.hidden = false;
    }
    closeUp.showModal();
}

// Creates binder filter options based off binder names inside Manabox CSV
function buildBinderOptions(csvRows){
    binderSelect.length = 1; // Resets the options besides the "All" option
    const uniqueBinders = new Set(csvRows.map(card => card["Binder Name"])); // Pulls unique binder names
    const uniqueBindersArray = Array.from(uniqueBinders).sort(); 

    // Creates the option with given name and value. Then appends it to the binder filter selector
    uniqueBindersArray.forEach(binder => {
        const newBinder = document.createElement("option");
        newBinder.value = binder;
        newBinder.textContent = binder;
        binderSelect.appendChild(newBinder);
    });
}

// Pulls Card Batches Data from Scryfall API
async function checkBatch(batchIds){
    try{
        const batch = batchIds.map(id => ({id: id}));
        const response = await fetch("https://api.scryfall.com/cards/collection", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ identifiers: batch}),
        });

        if (!response.ok){
            const errorData = await response.json();
            showError(errorData.details);
            return null;
        }
        const batchData = await response.json();
        return batchData;

    } catch (error){
        showError("Couldn't reach Scryfall. Check your internet connection.");
        console.log(error);
        return null;
    }

}

// Creates a timed delay
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// cardCollection: array of CSV rows
//    row["Scryfall ID"], row.Name, row.Quantity
//
// uniqueIds: array of plain ID strings
//    ["abc", "def", ...]
//
// savedData: scryfallData after JSON.parse
//    savedData.fetchedAt    -> when we saved it
//    savedData.cards        -> object, the keys are IDs
//    savedData.cards["abc"] -> { id, name, colors, type, cmc, price, imageFront, imageBack }
// Grabs the collections card data from Scryfall using the stored card list, checkBatch and getUniqueIds functions.
loadButton.addEventListener("click", async function () {
    clearError();
    loadButton.disabled = true;
    const oneDayMS = 24 * 60 * 60 * 1000;
    const csvCards = localStorage.getItem("cards");
    const scryfallData = localStorage.getItem("collectionData");
    
    // CSV Check
    if(csvCards === null){
        showError("Import a CSV first");
        loadButton.disabled = false;
        return;
    }

    const cardCollection = JSON.parse(csvCards);
    const uniqueIds = getUniqueIds(cardCollection);
    let cardsToKeep = {};          // saved cards we're adding onto
    let fetchedAt = Date.now();    // the time we'll save
    let idsToFetch = uniqueIds;    // fetch everything unless we find out otherwise

    if(scryfallData !== null){
        const savedData = JSON.parse(scryfallData);
        if (Date.now() - savedData.fetchedAt < oneDayMS){
            idsToFetch = uniqueIds.filter(function(id){
                return !savedData.cards[id];
            });
            if (idsToFetch.length === 0){
                console.log("Using previously saved card collection's data");
                loadButton.disabled = false;
                return;
            }
            cardsToKeep = savedData.cards;
            fetchedAt = savedData.fetchedAt;
        }
    }
    const batches = cardBatches(idsToFetch, batchSize);

    const foundCards = [];
    const notFound = [];

    let stoppedEarly = false;

    for (const batch of batches) {
        const batchData = await checkBatch(batch);

        if (batchData === null){
            stoppedEarly = true;
            showError("Scryfall stopped responding partway through. Wait a minute and try again");
            break;
        }

        for (const notFoundCard of batchData.not_found) {
            notFound.push(notFoundCard);
        }

        for (const foundCard of batchData.data) {
            foundCards.push(foundCard);
        }
        await sleep(600);
    }
    if (notFound.length >= 1 && !stoppedEarly){
        const notFoundCardNames = notFound.map(item => cardCollection.find(card => card["Scryfall ID"] === item.id).Name).join(", ");
        showError("Couldn't find these cards on Scryfall: " + notFoundCardNames);
    }
    if (!stoppedEarly){
        saveCardData(foundCards, cardsToKeep, fetchedAt);
        applyFilters();
    }
    console.log(foundCards.length);
    loadButton.disabled = false;

});

// Save collection data to localStorage.
function saveCardData(foundCards, cardsToKeep, fetchedAt){
    foundCards.forEach(function(card){
        cardsToKeep[card.id] = makeSavedCard(card);
    });
    try {
        localStorage.setItem("collectionData", JSON.stringify({fetchedAt: fetchedAt, cards: cardsToKeep}));
    } catch (error) {
        showError("Your collection is too big to save in this browser");
        console.log(error);
    }
}
function makeSavedCard(card){
    const savedCard = {id: card.id, name: card.name, colors: card.color_identity, type: card.type_line, cmc: card.cmc, price: card.prices.usd};
    if(!card.image_uris){
        savedCard.imageFront =  card.card_faces[0].image_uris.small;
        savedCard.imageBack = card.card_faces[1].image_uris.small;    
    } else{
        savedCard.imageFront = card.image_uris.small;
        savedCard.imageBack = null;
    }
    return savedCard;
}

// Takes the CSV card rows and returns an array of unique Scryfall IDs.
function getUniqueIds(cards){ 
    const uniqueCards = new Set(cards.map(card => card["Scryfall ID"]));
    const uniqueCardsArray = Array.from(uniqueCards);
    return uniqueCardsArray;
}

// Takes any array and returns an array of smaller arrays. More specifically used for spliting the inputed collection into batches.
function cardBatches(items, size){
    const batches = [];
    for (let i = 0; i < items.length; i += size){
        batches.push(items.slice(i, i + size));
    }
    return batches;
}

// Takes error message and displays it on site.
function showError(message){
    errorMessage.textContent = message;
}

// Clears previous error message
function clearError(){
    errorMessage.textContent = "";
}

// Returns the saved Scryfall cards, or an empty object if there are none
function getSavedCards() {
    const cardData = JSON.parse(localStorage.getItem("collectionData"));
    if (cardData === null) return {};
    return cardData.cards;
}

// On page load, check if there are saved cards in localStorage and display them. As well as fills the binder filter
const csvCards = localStorage.getItem("cards");
if (csvCards !== null) {
    buildBinderOptions(JSON.parse(csvCards));
    showCards(JSON.parse(csvCards));
}
