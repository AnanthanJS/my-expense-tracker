const fs = require('node:fs');
const path = require('node:path');
const {
  withAndroidManifest,
  withAndroidStyles,
  withDangerousMod,
  AndroidConfig,
} = require('@expo/config-plugins');

const ACTIVITY_NAME = '.QuickAddExpenseActivity';
const THEME_NAME = 'Theme.QuickAddDialog';
const QUICK_ADD_SCHEME = 'expensetracker-quickadd';
const QUICK_ADD_HOST = 'open';

function buildQuickAddKotlin(packageName) {
  return `package ${packageName}

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.database.sqlite.SQLiteDatabase
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.Editable
import android.text.InputType
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONArray
import org.json.JSONObject
import java.text.DecimalFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.roundToLong

class QuickAddExpenseActivity : Activity() {

    private data class Palette(
        val isDark: Boolean,
        val backdrop: Int,
        val surface: Int,
        val surfaceLight: Int,
        val border: Int,
        val text: Int,
        val textMuted: Int,
        val textDim: Int,
        val primary: Int,
        val onPrimary: Int,
        val dangerText: Int,
        val handle: Int,
    )

    private data class QuickPreset(
        val description: String,
        val amount: Double,
        val category: String,
        val count: Int,
        val lastDate: String,
    )

    private data class StoredSettings(
        val currency: String,
        val theme: String,
        val categories: List<String>,
        val rules: Map<String, String>,
        val presets: List<QuickPreset>,
    )

    private lateinit var settings: StoredSettings
    private lateinit var palette: Palette
    private lateinit var amountInput: EditText
    private lateinit var descInput: EditText
    private lateinit var errorText: TextView
    private lateinit var dateSubtitle: TextView
    private lateinit var chipsContainer: LinearLayout
    private lateinit var todayPill: TextView
    private lateinit var yesterdayPill: TextView
    private lateinit var rootContainer: FrameLayout
    private lateinit var sheetCard: LinearLayout
    private lateinit var backdropDrawable: ColorDrawable

    private var selectedCategory: String = "Other"
    private var categoryManuallySelected: Boolean = false
    private var selectedDateIso: String = ""
    private var isTodaySelected: Boolean = true
    private var isFormattingAmount: Boolean = false
    private var isDismissing: Boolean = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            overrideActivityTransition(OVERRIDE_TRANSITION_OPEN, 0, 0)
            overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE, 0, 0)
        } else {
            @Suppress("DEPRECATION")
            overridePendingTransition(0, 0)
        }

        window.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        window.setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or
                WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
        }

        settings = loadStoredSettings()
        palette = resolvePalette(settings.theme)
        selectedCategory = settings.categories.firstOrNull() ?: "Other"
        selectedDateIso = formatIsoDate(Calendar.getInstance())
        isTodaySelected = true
        categoryManuallySelected = false
        isDismissing = false

        buildUi()
        playEnterAnimation()
        focusAmountWithKeyboard()
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        setIntent(intent)
        settings = loadStoredSettings()
        palette = resolvePalette(settings.theme)
        selectedCategory = settings.categories.firstOrNull() ?: "Other"
        selectedDateIso = formatIsoDate(Calendar.getInstance())
        isTodaySelected = true
        categoryManuallySelected = false
        isDismissing = false
        buildUi()
        playEnterAnimation()
        focusAmountWithKeyboard()
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        dismissSilently()
    }

    private fun buildUi() {
        backdropDrawable = ColorDrawable(Color.TRANSPARENT)
        rootContainer = FrameLayout(this).apply {
            background = backdropDrawable
            isClickable = true
            isFocusable = true
            setOnClickListener { dismissSilently() }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            rootContainer.setOnApplyWindowInsetsListener { v, insets ->
                val bars = insets.getInsets(WindowInsets.Type.systemBars())
                val ime = insets.getInsets(WindowInsets.Type.ime())
                val bottomInset = maxOf(bars.bottom, ime.bottom)
                v.setPadding(
                    bars.left + dp(12),
                    bars.top + dp(16),
                    bars.right + dp(12),
                    bottomInset + dp(12),
                )
                insets
            }
        } else {
            rootContainer.setPadding(dp(12), dp(24), dp(12), dp(16))
        }

        sheetCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            isClickable = true
            isFocusable = true
            background = roundedDrawable(palette.surface, 24f, palette.border, 1)
            setPadding(dp(18), dp(10), dp(18), dp(16))
            elevation = dp(12).toFloat()
        }

        // Drag handle indicator
        val handle = View(this).apply {
            background = roundedDrawable(palette.handle, 999f)
        }
        sheetCard.addView(
            handle,
            LinearLayout.LayoutParams(dp(38), dp(4)).apply {
                gravity = Gravity.CENTER_HORIZONTAL
                bottomMargin = dp(12)
            }
        )

        // Header row
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val titleWrap = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        val titleText = TextView(this).apply {
            text = "Quick add expense"
            setTextColor(palette.text)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
        }
        dateSubtitle = TextView(this).apply {
            text = buildDateSubtitle()
            setTextColor(palette.textDim)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }
        titleWrap.addView(titleText)
        titleWrap.addView(dateSubtitle)
        header.addView(
            titleWrap,
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        )

        val closeBtn = TextView(this).apply {
            text = "×"
            gravity = Gravity.CENTER
            contentDescription = "Close quick add"
            setTextColor(palette.textMuted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
            background = roundedDrawable(palette.surfaceLight, 999f)
            setOnClickListener { dismissSilently() }
        }
        header.addView(closeBtn, LinearLayout.LayoutParams(dp(36), dp(36)))
        sheetCard.addView(
            header,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(12)
            }
        )

        // Amount input row
        val amountBox = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundedDrawable(palette.surfaceLight, 14f, palette.primary, 2)
            setPadding(dp(14), dp(8), dp(14), dp(8))
        }
        val currencyView = TextView(this).apply {
            text = settings.currency
            setTextColor(palette.primary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setPadding(0, 0, dp(8), 0)
        }
        amountInput = EditText(this).apply {
            hint = "0.00"
            setHintTextColor(palette.textDim)
            setTextColor(palette.text)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 26f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            background = null
            setPadding(0, dp(2), 0, dp(2))
            isSingleLine = true
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
            imeOptions = EditorInfo.IME_ACTION_NEXT
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_NEXT) {
                    descInput.requestFocus()
                    true
                } else {
                    false
                }
            }
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                override fun afterTextChanged(s: Editable?) {
                    if (isFormattingAmount || s == null) return
                    val cleaned = cleanNumericInput(s.toString())
                    if (cleaned != s.toString()) {
                        isFormattingAmount = true
                        setText(cleaned)
                        setSelection(cleaned.length)
                        isFormattingAmount = false
                    }
                    if (errorText.visibility == View.VISIBLE) {
                        errorText.visibility = View.GONE
                    }
                }
            })
        }
        amountBox.addView(currencyView)
        amountBox.addView(
            amountInput,
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        )
        sheetCard.addView(
            amountBox,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        errorText = TextView(this).apply {
            visibility = View.GONE
            setTextColor(palette.dangerText)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(dp(4), dp(4), dp(4), 0)
        }
        sheetCard.addView(errorText)

        // Quick repeat preset chips (top 3 frequent expenses)
        if (settings.presets.isNotEmpty()) {
            val presetScroll = HorizontalScrollView(this).apply {
                isHorizontalScrollBarEnabled = false
            }
            val presetRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            for (preset in settings.presets) {
                val catColor = getCategoryColor(preset.category)
                val pill = LinearLayout(this).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    background = roundedDrawable(palette.surfaceLight, 999f, palette.border, 1)
                    setPadding(dp(10), dp(6), dp(11), dp(6))
                    setOnClickListener {
                        val amtText = formatAmount(preset.amount)
                        isFormattingAmount = true
                        amountInput.setText(amtText)
                        amountInput.setSelection(amtText.length)
                        isFormattingAmount = false
                        descInput.setText(preset.description)
                        descInput.setSelection(preset.description.length)
                        if (settings.categories.contains(preset.category)) {
                            selectedCategory = preset.category
                            categoryManuallySelected = true
                            renderCategoryChips()
                        }
                        if (errorText.visibility == View.VISIBLE) {
                            errorText.visibility = View.GONE
                        }
                    }
                }
                val dot = View(this).apply {
                    background = roundedDrawable(catColor, 999f)
                }
                pill.addView(dot, LinearLayout.LayoutParams(dp(6), dp(6)).apply { marginEnd = dp(5) })
                val label = TextView(this).apply {
                    text = "\${preset.description} · \${settings.currency}\${formatAmount(preset.amount)}"
                    maxLines = 1
                    ellipsize = TextUtils.TruncateAt.END
                    setTextColor(palette.textMuted)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                }
                pill.addView(label)
                presetRow.addView(
                    pill,
                    LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                        marginEnd = dp(7)
                    }
                )
            }
            presetScroll.addView(presetRow)
            sheetCard.addView(
                presetScroll,
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    topMargin = dp(10)
                }
            )
        }

        // Description input
        descInput = EditText(this).apply {
            hint = "What was this for? (optional)"
            setHintTextColor(palette.textDim)
            setTextColor(palette.text)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            background = roundedDrawable(palette.surfaceLight, 12f, palette.border, 1)
            setPadding(dp(14), dp(11), dp(14), dp(11))
            isSingleLine = true
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            imeOptions = EditorInfo.IME_ACTION_DONE
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_DONE) {
                    saveExpenseAndFinish()
                    true
                } else {
                    false
                }
            }
            addTextChangedListener(object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                override fun afterTextChanged(s: Editable?) {
                    if (categoryManuallySelected || s == null) return
                    val matched = resolveCategoryByRules(
                        s.toString(),
                        settings.rules,
                        settings.categories,
                        settings.categories.firstOrNull() ?: "Other"
                    )
                    if (matched != selectedCategory) {
                        selectedCategory = matched
                        renderCategoryChips()
                    }
                }
            })
        }
        sheetCard.addView(
            descInput,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(10)
            }
        )

        // Category chips
        val chipScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
        }
        chipsContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(2), 0, dp(2))
        }
        chipScroll.addView(chipsContainer)
        sheetCard.addView(
            chipScroll,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12)
            }
        )
        renderCategoryChips()

        // Date selector + footer actions
        val dateRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        todayPill = buildDatePill("Today") {
            isTodaySelected = true
            selectedDateIso = formatIsoDate(Calendar.getInstance())
            updateDateUi()
        }
        yesterdayPill = buildDatePill("Yesterday") {
            isTodaySelected = false
            val cal = Calendar.getInstance()
            cal.add(Calendar.DAY_OF_YEAR, -1)
            selectedDateIso = formatIsoDate(cal)
            updateDateUi()
        }
        dateRow.addView(
            todayPill,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(34)).apply {
                marginEnd = dp(8)
            }
        )
        dateRow.addView(
            yesterdayPill,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(34))
        )
        sheetCard.addView(
            dateRow,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(12)
            }
        )
        updateDateUi()

        val footer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val moreBtn = TextView(this).apply {
            text = "More options"
            setTextColor(palette.textMuted)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setPadding(dp(8), dp(10), dp(12), dp(10))
            setOnClickListener { openFullAppForm() }
        }
        footer.addView(
            moreBtn,
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        )

        val saveBtn = TextView(this).apply {
            text = "Save"
            gravity = Gravity.CENTER
            setTextColor(palette.onPrimary)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            background = roundedDrawable(palette.primary, 999f)
            setPadding(dp(26), dp(11), dp(26), dp(11))
            minHeight = dp(44)
            setOnClickListener { saveExpenseAndFinish() }
        }
        footer.addView(saveBtn)
        sheetCard.addView(
            footer,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(14)
            }
        )

        val sheetLp = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM
        )
        rootContainer.addView(sheetCard, sheetLp)
        setContentView(rootContainer)
    }

    private fun buildDatePill(label: String, onClick: () -> Unit): TextView {
        return TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(dp(14), 0, dp(14), 0)
            setOnClickListener { onClick() }
        }
    }

    private fun updateDateUi() {
        dateSubtitle.text = buildDateSubtitle()
        applyDatePillStyle(todayPill, isTodaySelected)
        applyDatePillStyle(yesterdayPill, !isTodaySelected)
    }

    private fun applyDatePillStyle(pill: TextView, active: Boolean) {
        if (active) {
            pill.setTextColor(palette.primary)
            pill.typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            pill.background = roundedDrawable(withAlpha(palette.primary, 0x22), 999f, palette.primary, 1)
        } else {
            pill.setTextColor(palette.textMuted)
            pill.typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            pill.background = roundedDrawable(palette.surfaceLight, 999f, palette.border, 1)
        }
    }

    private fun renderCategoryChips() {
        chipsContainer.removeAllViews()
        for (cat in settings.categories) {
            val selected = cat == selectedCategory
            val catColor = getCategoryColor(cat)

            val chip = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(11), dp(7), dp(12), dp(7))
                background = if (selected) {
                    roundedDrawable(withAlpha(catColor, 0x2A), 999f, catColor, 1)
                } else {
                    roundedDrawable(palette.surfaceLight, 999f, palette.border, 1)
                }
                setOnClickListener {
                    selectedCategory = cat
                    categoryManuallySelected = true
                    renderCategoryChips()
                }
            }

            val dot = View(this).apply {
                background = roundedDrawable(catColor, 999f)
            }
            chip.addView(
                dot,
                LinearLayout.LayoutParams(dp(8), dp(8)).apply {
                    marginEnd = dp(6)
                }
            )

            val label = TextView(this).apply {
                text = cat
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                setTextColor(if (selected) palette.text else palette.textMuted)
                typeface = if (selected) {
                    Typeface.create("sans-serif-medium", Typeface.BOLD)
                } else {
                    Typeface.create("sans-serif", Typeface.NORMAL)
                }
            }
            chip.addView(label)

            chipsContainer.addView(
                chip,
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(8)
                }
            )
        }
    }

    private fun focusAmountWithKeyboard() {
        amountInput.requestFocus()
        amountInput.postDelayed({
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.showSoftInput(amountInput, InputMethodManager.SHOW_IMPLICIT)
        }, 80)
    }

    private fun saveExpenseAndFinish() {
        val rawAmount = amountInput.text?.toString()?.trim().orEmpty()
        val parsedAmount = parsePositiveMoney(rawAmount)
        if (parsedAmount == null) {
            errorText.text = "Enter a valid amount greater than 0."
            errorText.visibility = View.VISIBLE
            amountInput.requestFocus()
            return
        }

        val rawDesc = descInput.text?.toString()?.trim().orEmpty()
        val description = if (rawDesc.isNotEmpty()) rawDesc else selectedCategory
        val category = selectedCategory.ifBlank { settings.categories.firstOrNull() ?: "Other" }
        val dateIso = selectedDateIso.ifBlank { formatIsoDate(Calendar.getInstance()) }

        val saved = persistExpense(
            description = description,
            amount = parsedAmount,
            category = category,
            dateIso = dateIso
        )
        if (!saved) {
            errorText.text = "Could not save expense. Please try again."
            errorText.visibility = View.VISIBLE
            return
        }

        broadcastWidgetUpdates()
        val formatted = formatAmount(parsedAmount)
        Toast.makeText(
            applicationContext,
            "Saved \${settings.currency}\$formatted · \$category",
            Toast.LENGTH_SHORT
        ).show()
        dismissSilently()
    }

    private fun openFullAppForm() {
        val builder = Uri.Builder()
            .scheme("expensetracker")
            .authority("add-expense")
        val rawAmount = amountInput.text?.toString()?.trim().orEmpty()
        val rawDesc = descInput.text?.toString()?.trim().orEmpty()
        if (rawAmount.isNotEmpty()) builder.appendQueryParameter("amount", rawAmount)
        if (rawDesc.isNotEmpty()) builder.appendQueryParameter("description", rawDesc)
        if (selectedCategory.isNotEmpty()) builder.appendQueryParameter("category", selectedCategory)
        if (selectedDateIso.isNotEmpty()) builder.appendQueryParameter("date", selectedDateIso)

        val intent = Intent(Intent.ACTION_VIEW, builder.build()).apply {
            setPackage(packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        try {
            startActivity(intent)
        } catch (_: Exception) {
            // Fallback to plain launcher activity
            packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }
        }
        dismissSilently(skipExitAnim = true)
    }

    private fun playEnterAnimation() {
        val targetAlpha = Color.alpha(palette.backdrop)
        backdropDrawable.color = withAlpha(Color.BLACK, 0)
        sheetCard.alpha = 0f
        sheetCard.translationY = dp(42).toFloat()

        ValueAnimator.ofInt(0, targetAlpha).apply {
            duration = 180L
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                backdropDrawable.color = withAlpha(Color.BLACK, anim.animatedValue as Int)
            }
            start()
        }

        sheetCard.animate()
            .alpha(1f)
            .translationY(0f)
            .setDuration(220L)
            .setInterpolator(DecelerateInterpolator(2.0f))
            .start()
    }

    private fun dismissSilently(skipExitAnim: Boolean = false) {
        if (isDismissing) return
        isDismissing = true

        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.hideSoftInputFromWindow(window.decorView.windowToken, 0)

        if (skipExitAnim) {
            finish()
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                @Suppress("DEPRECATION")
                overridePendingTransition(0, 0)
            }
            return
        }

        val currentAlpha = Color.alpha(backdropDrawable.color)
        ValueAnimator.ofInt(currentAlpha, 0).apply {
            duration = 140L
            interpolator = AccelerateInterpolator()
            addUpdateListener { anim ->
                backdropDrawable.color = withAlpha(Color.BLACK, anim.animatedValue as Int)
            }
            start()
        }

        sheetCard.animate()
            .alpha(0f)
            .translationY(dp(32).toFloat())
            .setDuration(140L)
            .setInterpolator(AccelerateInterpolator())
            .setListener(object : AnimatorListenerAdapter() {
                override fun onAnimationEnd(animation: Animator) {
                    finish()
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                        @Suppress("DEPRECATION")
                        overridePendingTransition(0, 0)
                    }
                }
            })
            .start()
    }

    private fun persistExpense(
        description: String,
        amount: Double,
        category: String,
        dateIso: String,
    ): Boolean {
        var db: SQLiteDatabase? = null
        return try {
            val dbFile = getDatabasePath(DB_NAME)
            dbFile.parentFile?.mkdirs()
            db = SQLiteDatabase.openOrCreateDatabase(dbFile, null)
            db.execSQL(
                "CREATE TABLE IF NOT EXISTS \$TABLE_NAME (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
            )
            db.beginTransaction()
            try {
                val existingJson = readKey(db, EXPENSES_KEY)
                val existingArray = if (existingJson != null) {
                    try {
                        JSONArray(existingJson)
                    } catch (_: Exception) {
                        JSONArray()
                    }
                } else {
                    JSONArray()
                }

                val newObj = JSONObject().apply {
                    put("id", createUniqueId("exp"))
                    put("description", description)
                    put("amount", amount)
                    put("category", category)
                    put("date", dateIso)
                }

                val list = mutableListOf<JSONObject>()
                list.add(newObj)
                for (i in 0 until existingArray.length()) {
                    existingArray.optJSONObject(i)?.let { list.add(it) }
                }
                list.sortByDescending { it.optString("date", "").take(10) }

                val outArray = JSONArray()
                for (item in list) {
                    outArray.put(item)
                }

                val cv = ContentValues().apply {
                    put("key", EXPENSES_KEY)
                    put("value", outArray.toString())
                }
                db.insertWithOnConflict(TABLE_NAME, null, cv, SQLiteDatabase.CONFLICT_REPLACE)
                db.setTransactionSuccessful()
                true
            } finally {
                db.endTransaction()
            }
        } catch (_: Exception) {
            false
        } finally {
            db?.close()
        }
    }

    private fun loadStoredSettings(): StoredSettings {
        val defaults = StoredSettings(
            currency = "₹",
            theme = "system",
            categories = DEFAULT_CATEGORIES,
            rules = emptyMap(),
            presets = emptyList()
        )
        val dbFile = getDatabasePath(DB_NAME)
        if (!dbFile.exists()) return defaults

        var db: SQLiteDatabase? = null
        return try {
            db = SQLiteDatabase.openDatabase(dbFile.path, null, SQLiteDatabase.OPEN_READONLY)
            val presets = loadQuickPresets(db)
            val raw = readKey(db, SETTINGS_KEY)
            if (raw == null) return defaults.copy(presets = presets)

            val obj = JSONObject(raw)
            val currency = obj.optString("currency", "₹").ifBlank { "₹" }
            val theme = obj.optString("theme", "system").ifBlank { "system" }

            val categories = mutableListOf<String>()
            val catArray = obj.optJSONArray("categories")
            if (catArray != null) {
                for (i in 0 until catArray.length()) {
                    val cat = catArray.optString(i, "").trim()
                    if (cat.isNotEmpty() && !categories.contains(cat)) {
                        categories.add(cat)
                    }
                }
            }

            val rules = mutableMapOf<String, String>()
            val rulesObj = obj.optJSONObject("categorizationRules")
            if (rulesObj != null) {
                val keys = rulesObj.keys()
                while (keys.hasNext()) {
                    val k = keys.next()
                    val v = rulesObj.optString(k, "").trim()
                    if (k.trim().isNotEmpty() && v.isNotEmpty()) {
                        rules[k] = v
                    }
                }
            }

            StoredSettings(
                currency = currency,
                theme = theme,
                categories = if (categories.isNotEmpty()) categories else DEFAULT_CATEGORIES,
                rules = rules,
                presets = presets
            )
        } catch (_: Exception) {
            defaults
        } finally {
            db?.close()
        }
    }

    private fun loadQuickPresets(db: SQLiteDatabase): List<QuickPreset> {
        return try {
            val raw = readKey(db, EXPENSES_KEY) ?: return emptyList()
            val arr = JSONArray(raw)
            val cutoffCal = Calendar.getInstance()
            cutoffCal.add(Calendar.DAY_OF_YEAR, -60)
            val cutoffIso = formatIsoDate(cutoffCal)

            val buckets = mutableMapOf<String, QuickPreset>()
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                if (obj.optJSONObject("loan") != null) continue
                val desc = obj.optString("description", "").trim()
                val amt = obj.optDouble("amount", Double.NaN)
                val cat = obj.optString("category", "Other").trim().ifEmpty { "Other" }
                val date = obj.optString("date", "").take(10)
                if (desc.isEmpty() || !amt.isFinite() || amt <= 0.0 || date < cutoffIso) continue
                val rounded = (amt * 100.0).roundToLong() / 100.0
                val key = "\${desc.lowercase(Locale.ROOT)}|\${cat.lowercase(Locale.ROOT)}|\$rounded"
                val prev = buckets[key]
                if (prev != null) {
                    buckets[key] = prev.copy(
                        count = prev.count + 1,
                        lastDate = if (date > prev.lastDate) date else prev.lastDate
                    )
                } else {
                    buckets[key] = QuickPreset(desc, rounded, cat, 1, date)
                }
            }

            buckets.values
                .sortedWith(compareByDescending<QuickPreset> { it.count }.thenByDescending { it.lastDate })
                .take(3)
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun readKey(db: SQLiteDatabase, key: String): String? {
        return try {
            db.rawQuery(
                "SELECT value FROM \$TABLE_NAME WHERE key = ? LIMIT 1",
                arrayOf(key)
            ).use { cursor ->
                if (cursor.moveToFirst()) cursor.getString(0) else null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun broadcastWidgetUpdates() {
        val manager = AppWidgetManager.getInstance(applicationContext)
        val widgetClasses = listOf(
            "\${packageName}.widget.MonthlySpendWidget",
            "\${packageName}.widget.QuickLogWidget",
            "\${packageName}.widget.LoansBillsWidget",
            "\${packageName}.widget.BudgetGaugeWidget",
            "\${packageName}.widget.RecentExpensesWidget",
            "\${packageName}.widget.WeeklyChartWidget"
        )
        for (className in widgetClasses) {
            try {
                val component = ComponentName(packageName, className)
                val ids = manager.getAppWidgetIds(component)
                if (ids.isNotEmpty()) {
                    val updateIntent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).apply {
                        this.component = component
                        putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                    }
                    sendBroadcast(updateIntent)
                }
            } catch (_: Exception) {
                // Ignore if a widget provider class isn't registered
            }
        }
    }

    private fun resolvePalette(themePreference: String): Palette {
        val systemDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        val isDark = when (themePreference) {
            "dark" -> true
            "light" -> false
            else -> systemDark
        }
        return if (isDark) {
            Palette(
                isDark = true,
                backdrop = Color.parseColor("#66000000"),
                surface = Color.parseColor("#141414"),
                surfaceLight = Color.parseColor("#1F1F1F"),
                border = Color.parseColor("#2E2E2E"),
                text = Color.parseColor("#F8FAFC"),
                textMuted = Color.parseColor("#CBD5E1"),
                textDim = Color.parseColor("#8B98A9"),
                primary = Color.parseColor("#60A5FA"),
                onPrimary = Color.parseColor("#000000"),
                dangerText = Color.parseColor("#F87171"),
                handle = Color.parseColor("#3F3F46"),
            )
        } else {
            Palette(
                isDark = false,
                backdrop = Color.parseColor("#47000000"),
                surface = Color.parseColor("#FFFFFF"),
                surfaceLight = Color.parseColor("#F1F5F9"),
                border = Color.parseColor("#E2E8F0"),
                text = Color.parseColor("#0F172A"),
                textMuted = Color.parseColor("#475569"),
                textDim = Color.parseColor("#5B6B80"),
                primary = Color.parseColor("#2563EB"),
                onPrimary = Color.parseColor("#FFFFFF"),
                dangerText = Color.parseColor("#B91C1C"),
                handle = Color.parseColor("#CBD5E1"),
            )
        }
    }

    private fun buildDateSubtitle(): String {
        val cal = Calendar.getInstance()
        if (!isTodaySelected) cal.add(Calendar.DAY_OF_YEAR, -1)
        val pretty = SimpleDateFormat("EEE, d MMM", Locale.getDefault()).format(cal.time)
        return if (isTodaySelected) "Today · \$pretty" else "Yesterday · \$pretty"
    }

    private fun roundedDrawable(
        fillColor: Int,
        radiusDp: Float,
        strokeColor: Int? = null,
        strokeWidthDp: Int = 0,
    ): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setColor(fillColor)
            if (strokeColor != null && strokeWidthDp > 0) {
                setStroke(dp(strokeWidthDp), strokeColor)
            }
        }
    }

    private fun withAlpha(color: Int, alpha: Int): Int {
        return Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color))
    }

    private fun dp(value: Int): Int = dp(value.toFloat())

    private fun dp(value: Float): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            resources.displayMetrics
        ).toInt()
    }

    companion object {
        private const val DB_NAME = "RKStorage"
        private const val TABLE_NAME = "catalystLocalStorage"
        private const val EXPENSES_KEY = "@expenses_v1"
        private const val SETTINGS_KEY = "@settings_v1"
        private const val MAX_AMOUNT = 1_000_000_000.0
        private val idSeq = AtomicInteger(0)

        private val DEFAULT_CATEGORIES = listOf(
            "Food", "Transport", "Shopping", "Bills", "Entertainment", "Health", "Other"
        )

        private val CATEGORY_HEX = mapOf(
            "Food" to "#f87171",
            "Transport" to "#60a5fa",
            "Shopping" to "#fbbf24",
            "Bills" to "#c084fc",
            "Entertainment" to "#4ade80",
            "Health" to "#fb7185",
            "Other" to "#94a3b8"
        )
        private val PALETTE_COLORS = CATEGORY_HEX.values.toList()

        private fun getCategoryColor(name: String): Int {
            CATEGORY_HEX[name]?.let { return Color.parseColor(it) }
            var hash = 0L
            for (ch in name) {
                hash = ((hash * 31L) + ch.code.toLong()) and 0xFFFFFFFFL
            }
            val hex = PALETTE_COLORS[(hash % PALETTE_COLORS.size).toInt()]
            return Color.parseColor(hex)
        }

        private fun createUniqueId(prefix: String): String {
            val seq = idSeq.incrementAndGet() % 100000
            val rand = UUID.randomUUID().toString().replace("-", "").take(8)
            return "\$prefix-\${System.currentTimeMillis()}-\$seq-\$rand"
        }

        private fun formatIsoDate(calendar: Calendar): String {
            return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(calendar.time)
        }

        private fun formatAmount(amount: Double): String {
            val df = DecimalFormat("0.##")
            return df.format(amount)
        }

        private fun cleanNumericInput(raw: String): String {
            val stripped = raw.replace(Regex("[^0-9.]"), "")
            val firstDot = stripped.indexOf('.')
            if (firstDot == -1) return stripped
            val before = stripped.substring(0, firstDot + 1)
            val after = stripped.substring(firstDot + 1).replace(".", "").take(2)
            return before + after
        }

        private fun parsePositiveMoney(raw: String): Double? {
            val cleaned = raw.replace(",", "").replace(" ", "").trim()
            if (cleaned.isEmpty()) return null
            if (!Regex("^(?:\\\\d+(?:\\\\.\\\\d+)?|\\\\.\\\\d+)$").matches(cleaned)) return null
            val num = cleaned.toDoubleOrNull() ?: return null
            if (!num.isFinite() || num <= 0.0 || num > MAX_AMOUNT) return null
            return (num * 100.0).roundToLong() / 100.0
        }

        private fun resolveCategoryByRules(
            description: String,
            rules: Map<String, String>,
            availableCategories: List<String>,
            fallback: String,
        ): String {
            val desc = description.trim().lowercase(Locale.ROOT)
            if (desc.isEmpty() || rules.isEmpty()) return fallback

            val exact = rules[desc]
            if (exact != null && availableCategories.contains(exact)) return exact

            val sorted = rules.entries
                .filter { it.key.trim().isNotEmpty() && availableCategories.contains(it.value) }
                .sortedByDescending { it.key.trim().length }

            for ((keyword, category) in sorted) {
                if (desc.contains(keyword.trim().lowercase(Locale.ROOT))) {
                    return category
                }
            }
            return fallback
        }
    }
}
`;
}

function withQuickAddDialog(config) {
  // 1. Register translucent QuickAddExpenseActivity in AndroidManifest.xml
  config = withAndroidManifest(config, (modConfig) => {
    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    mainApp.activity = mainApp.activity ?? [];

    mainApp.activity = mainApp.activity.filter(
      (activity) => activity.$?.['android:name'] !== ACTIVITY_NAME,
    );

    mainApp.activity.push({
      $: {
        'android:name': ACTIVITY_NAME,
        'android:theme': `@style/${THEME_NAME}`,
        'android:exported': 'true',
        'android:excludeFromRecents': 'true',
        'android:noHistory': 'true',
        'android:taskAffinity': '',
        'android:launchMode': 'singleInstance',
        'android:windowSoftInputMode': 'adjustResize|stateVisible',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
          category: [
            { $: { 'android:name': 'android.intent.category.DEFAULT' } },
            { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
          ],
          data: [
            {
              $: {
                'android:scheme': QUICK_ADD_SCHEME,
                'android:host': QUICK_ADD_HOST,
              },
            },
          ],
        },
      ],
    });

    return modConfig;
  });

  // 2. Add translucent floating dialog style to res/values/styles.xml
  config = withAndroidStyles(config, (modConfig) => {
    const resources = modConfig.modResults.resources;
    resources.style = resources.style ?? [];

    resources.style = resources.style.filter((s) => s.$?.name !== THEME_NAME);
    resources.style.push({
      $: {
        name: THEME_NAME,
        parent: 'android:Theme.DeviceDefault.NoActionBar',
      },
      item: [
        { $: { name: 'android:windowIsTranslucent' }, _: 'true' },
        { $: { name: 'android:windowIsFloating' }, _: 'false' },
        { $: { name: 'android:windowBackground' }, _: '@android:color/transparent' },
        { $: { name: 'android:windowContentOverlay' }, _: '@null' },
        { $: { name: 'android:windowNoTitle' }, _: 'true' },
        { $: { name: 'android:windowDisablePreview' }, _: 'true' },
        { $: { name: 'android:windowAnimationStyle' }, _: '@null' },
        { $: { name: 'android:backgroundDimEnabled' }, _: 'false' },
        { $: { name: 'android:colorBackgroundCacheHint' }, _: '@null' },
        { $: { name: 'android:statusBarColor' }, _: '@android:color/transparent' },
        { $: { name: 'android:navigationBarColor' }, _: '@android:color/transparent' },
        { $: { name: 'android:windowDrawsSystemBarBackgrounds' }, _: 'true' },
      ],
    });

    return modConfig;
  });

  // 3. Write QuickAddExpenseActivity.kt into android/app/src/main/java/<package>/
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const packageName = modConfig.android?.package;
      if (!packageName) {
        throw new Error('withQuickAddDialog requires expo.android.package to be set.');
      }
      const javaDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app/src/main/java',
        ...packageName.split('.'),
      );
      fs.mkdirSync(javaDir, { recursive: true });
      const targetFile = path.join(javaDir, 'QuickAddExpenseActivity.kt');
      fs.writeFileSync(targetFile, buildQuickAddKotlin(packageName), 'utf8');
      return modConfig;
    },
  ]);

  return config;
}

module.exports = withQuickAddDialog;
