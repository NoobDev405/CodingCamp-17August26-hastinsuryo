# Requirements Document

## Introduction

The Expense and Budget Visualizer is a client-side web application that allows users to track personal expenses by category, view a running total balance, and visualize spending distribution through an interactive pie chart. The application requires no backend server, stores all data in the browser's Local Storage, and is built using HTML, CSS, and Vanilla JavaScript. It must function as both a standalone web page and a browser extension across all modern browsers.

## Glossary

- **Application**: The Expense and Budget Visualizer web application.
- **Transaction**: A single expense entry composed of an Item Name, an Amount, and a Category.
- **Item_Name**: A text label that identifies an expense (e.g., "Lunch", "Bus fare").
- **Amount**: A positive numeric value representing the cost of a transaction in the user's local currency.
- **Category**: One of three fixed classifications for a transaction: Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI area that displays all recorded transactions.
- **Balance_Display**: The UI element at the top of the Application that shows the total sum of all transaction amounts.
- **Pie_Chart**: A circular chart that shows the proportional spending distribution across all Categories.
- **Input_Form**: The UI form containing fields for Item_Name, Amount, and Category, along with a submit button.
- **Local_Storage**: The browser's built-in Web Storage API used for persisting transaction data client-side.
- **Validator**: The client-side logic responsible for checking Input_Form field values before a transaction is recorded.
- **Chart_Renderer**: The component responsible for drawing and updating the Pie_Chart using a charting library (e.g., Chart.js).
- **Storage_Manager**: The component responsible for reading from and writing to Local_Storage.
- **UI_Controller**: The component responsible for rendering the Transaction_List, Balance_Display, and triggering Chart_Renderer updates.

---

## Requirements

### Requirement 1: Transaction Input Form

**User Story:** As a user, I want to fill in an expense form with a name, amount, and category, so that I can record my spending quickly.

#### Acceptance Criteria

1. THE Application SHALL render the Input_Form containing an Item_Name text field (maximum 100 characters), an Amount numeric field (accepting values from 0.01 to 999,999.99), and a Category selector with the options Food, Transport, and Fun.
2. WHEN the user submits the Input_Form with all fields filled and a valid Amount in the range 0.01–999,999.99, THE Validator SHALL accept the submission and pass the Transaction data to the Storage_Manager.
3. IF the user submits the Input_Form with one or more empty fields, THEN THE Validator SHALL prevent the submission and display an inline error message identifying each missing field by name.
4. IF the user submits the Input_Form with an Amount value that is not a number in the range 0.01–999,999.99, THEN THE Validator SHALL prevent the submission and display an inline error message stating that Amount must be a positive number between 0.01 and 999,999.99.
5. WHEN the Input_Form is successfully submitted, THE Application SHALL clear the Item_Name field to empty, clear the Amount field to empty, and reset the Category selector to its first option (Food).

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see a scrollable list of all my transactions, so that I can review what I have spent money on.

#### Acceptance Criteria

1. THE UI_Controller SHALL render the Transaction_List as a scrollable container displaying all stored transactions in reverse-chronological order (most recent first).
2. THE UI_Controller SHALL display each Transaction in the Transaction_List with its Item_Name truncated to a maximum of 50 characters, Amount formatted to two decimal places with a currency symbol, and Category label.
3. THE UI_Controller SHALL render a delete button alongside each Transaction entry in the Transaction_List.
4. WHEN the user clicks the delete button for a Transaction, THE Storage_Manager SHALL remove that Transaction from Local_Storage and THE UI_Controller SHALL re-render the Transaction_List, the Balance_Display, and trigger the Chart_Renderer to update the Pie_Chart without requiring a page reload.
5. IF the Storage_Manager fails to remove the Transaction from Local_Storage, THEN THE UI_Controller SHALL display an error message indicating the deletion failed and preserve the Transaction in the Transaction_List unchanged.
6. WHILE the Transaction_List contains no transactions, THE UI_Controller SHALL display an empty-state message indicating that no expenses have been recorded yet.

---

### Requirement 3: Total Balance Display

**User Story:** As a user, I want to see my total spending displayed prominently at the top of the page, so that I always know how much I have spent in total.

#### Acceptance Criteria

1. THE UI_Controller SHALL render the Balance_Display at the top of the Application showing the sum of all Transaction Amounts formatted to two decimal places with a currency symbol prefix.
2. WHEN a new Transaction is successfully added via the Input_Form, THE UI_Controller SHALL update the Balance_Display to reflect the new total without requiring a page reload.
3. WHEN a Transaction is deleted from the Transaction_List, THE UI_Controller SHALL update the Balance_Display to reflect the recalculated total without requiring a page reload.
4. WHILE the Transaction_List contains no transactions, THE UI_Controller SHALL display a Balance_Display value of "$0.00".
5. THE UI_Controller SHALL support Balance_Display values in the range -999,999,999.99 to 999,999,999.99, formatted to two decimal places with a currency symbol prefix.
6. IF the Balance_Display recalculation fails, THEN THE UI_Controller SHALL retain the previous Balance_Display value and display an error message indicating the total could not be updated.

---

### Requirement 4: Spending Distribution Pie Chart

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand where my money is going at a glance.

#### Acceptance Criteria

1. THE Chart_Renderer SHALL render a Pie_Chart that displays the proportion of total spending for each Category (Food, Transport, Fun) that has at least one Transaction, where each slice's angular size is proportional to that Category's percentage of total spending, rounded to one decimal place.
2. WHEN a new Transaction is successfully added via the Input_Form, THE Chart_Renderer SHALL update the Pie_Chart to reflect the new spending distribution without requiring a page reload.
3. WHEN a Transaction is deleted, THE Chart_Renderer SHALL update the Pie_Chart to reflect the recalculated spending distribution without requiring a page reload.
4. THE Chart_Renderer SHALL assign a distinct color to each Category in the Pie_Chart such that no two Category slices share the same color and each color has a minimum contrast ratio of 3:1 against adjacent slices.
5. THE Chart_Renderer SHALL display, for each visible Category slice, a label or legend entry showing the Category name and its percentage of total spending rounded to one decimal place.
6. WHILE the Transaction_List contains no transactions, THE Chart_Renderer SHALL render the Pie_Chart in a placeholder state displaying a single neutral-colored circle and a "No data" label centered within or directly below the circle.
7. IF the total spending across all Categories is zero, THEN THE Chart_Renderer SHALL render the Pie_Chart in the placeholder state described in criterion 6, treating a zero-sum distribution as equivalent to no transactions.

---

### Requirement 5: Data Persistence via Local Storage

**User Story:** As a user, I want my expense data to be saved in the browser, so that my transactions are still visible when I reopen the page.

#### Acceptance Criteria

1. WHEN a Transaction is successfully added, THE Storage_Manager SHALL write the complete updated list of Transactions to Local_Storage as a serialized JSON string, completing the write operation before returning control to the caller.
2. WHEN a Transaction is deleted, THE Storage_Manager SHALL write the complete updated list of Transactions to Local_Storage as a serialized JSON string, replacing the previous stored value, completing the write operation before returning control to the caller.
3. WHEN the Application loads in the browser, THE Storage_Manager SHALL read the stored JSON string from Local_Storage and deserialize it into the Transaction list before any UI rendering begins.
4. WHEN the Application loads and Local_Storage contains a valid Transaction list of 0 to 10,000 Transactions, THE UI_Controller SHALL render the Transaction_List, Balance_Display, and Pie_Chart reflecting all previously stored Transactions within 500 milliseconds of the read completing.
5. IF the Application loads and Local_Storage contains no data for the designated key, THEN THE Storage_Manager SHALL initialize an empty Transaction list containing 0 Transactions and THE UI_Controller SHALL render the Application in its default empty state showing a zero balance and no Transaction entries.
6. IF the Application loads and Local_Storage contains a value for the designated key that cannot be parsed as valid JSON or does not conform to the Transaction list structure, THEN THE Storage_Manager SHALL discard the stored value, initialize an empty Transaction list, and THE UI_Controller SHALL render the Application in its default empty state showing a zero balance and no Transaction entries.
7. FOR ALL valid Transaction lists of 0 to 10,000 Transactions, serializing a Transaction list then deserializing the result SHALL produce a Transaction list where each Transaction has identical field values (amount, name, category, and id) to the corresponding Transaction in the original list.

---

### Requirement 6: Browser Compatibility and Standalone Operation

**User Story:** As a user, I want the application to work in any modern browser without installation, so that I can use it anywhere without a server or setup steps.

#### Acceptance Criteria

1. THE Application SHALL function correctly in the latest stable releases of Chrome, Firefox, Edge, and Safari without requiring a backend server.
2. THE Application SHALL be operable as a standalone web page opened directly from the file system (via a `file://` URL) or served from a local HTTP server, with all features available in both modes.
3. THE Application SHALL load and become interactive within 3 seconds on a standard broadband connection (minimum 25 Mbps download) when all assets including any charting library are loaded, measured from initial navigation to the point where the user can interact with the Transaction list.
4. THE Application SHALL maintain a responsive and interactive UI with no perceptible lag (under 100ms visual feedback) when the user adds or deletes a Transaction, measured from the moment the user confirms the action to the moment the UI reflects the change.
5. IF the Application is opened via a `file://` URL and a browser security policy blocks a required resource, THEN the Application SHALL display an error message indicating which feature is unavailable and instruct the user to use a local HTTP server instead.

---

### Requirement 7: File Structure and Code Organization

**User Story:** As a developer, I want the project to follow a simple, predictable folder structure, so that the code is easy to navigate and maintain.

#### Acceptance Criteria

1. THE Application SHALL include exactly one CSS file located in a `css/` directory that contains all styles for the Application.
2. THE Application SHALL include exactly one JavaScript file located in a `js/` directory that contains all client-side logic for the Application.
3. THE Application SHALL include one HTML file at the project root that serves as the single entry point and references the CSS file via a `<link>` element and the JavaScript file via a `<script>` element.
4. WHERE a charting library is used, THE Application SHALL load the charting library via a `<script src="...external URL...">` element in the HTML file, and the charting library SHALL NOT exist as a local file in the project directory.
5. IF a required file (HTML, CSS, or JS) is missing from its designated location, THEN THE Application SHALL fail to load and the browser console SHALL log an error identifying the missing file.
