"use strict";

const $ = (id) => document.getElementById(id);
const STORAGE_KEYS = {
  registration: "kotoslugiRegistration",
  verification: "kotoslugiEmailVerification"
};

const registrationPage = $("registration-page");
const accountPage = $("account-page");

function showAccountPage() {
  registrationPage.hidden = true;
  accountPage.hidden = false;
  document.title = "Картофельная кухня — личный кабинет";

  let account = null;
  try {
    account = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.registration) || "null");
  } catch (error) {
    console.error("Не удалось прочитать данные регистрации:", error);
  }

  if (!account) {
    const details = $("account-details");
    details.innerHTML = '<p class="account-intro">Данные регистрации не найдены. Вернитесь к форме и зарегистрируйтесь.</p>';
    return;
  }

  $("account-login").textContent = account.login || "—";
  $("account-email").textContent = account.email || "—";
  $("account-date").textContent = account.registeredAt || "—";
}

if (new URLSearchParams(window.location.search).get("page") === "account") {
  showAccountPage();
} else {
  initialiseRegistrationForm();
}

function initialiseRegistrationForm() {
  const form = $("registration-form");
  const loginInput = $("login");
  const emailInput = $("email");
  const passwordInput = $("password");
  const confirmPasswordInput = $("confirm-password");
  const captchaInput = $("not-robot");
  const verificationBox = $("verification-box");
  const verificationCodeInput = $("verification-code");
  const emailStatus = $("email-status");
  const formStatus = $("form-status");

  let emailVerified = false;
  let demoVerificationCode = "";

  function setFieldState(input, errorId, message) {
    const field = input.closest(".field");
    const errorElement = $(errorId);
    field.classList.remove("is-valid", "is-invalid");

    if (message) {
      field.classList.add("is-invalid");
      errorElement.textContent = message;
      input.setAttribute("aria-invalid", "true");
      return false;
    }

    field.classList.add("is-valid");
    errorElement.textContent = "";
    input.setAttribute("aria-invalid", "false");
    return true;
  }

  function validateLogin() {
    const value = loginInput.value.trim();
    if (!value) return setFieldState(loginInput, "login-error", "Введите логин.");
    if (!/^[a-zа-яё0-9._-]{3,24}$/i.test(value)) {
      return setFieldState(loginInput, "login-error", "От 3 до 24 символов: буквы, цифры, точка, дефис или подчёркивание.");
    }
    return setFieldState(loginInput, "login-error", "");
  }

  function validateEmail() {
    const value = emailInput.value.trim();
    if (!value) return setFieldState(emailInput, "email-error", "Введите адрес электронной почты.");
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(value)) {
      return setFieldState(emailInput, "email-error", "Проверьте формат адреса электронной почты.");
    }
    return setFieldState(emailInput, "email-error", "");
  }

  function passwordProblem(value) {
    if (value.length < 8) return "Пароль должен содержать не менее 8 символов.";
    if (!/[A-ZА-ЯЁ]/.test(value)) return "Добавьте хотя бы одну заглавную букву.";
    if (!/[a-zа-яё]/.test(value)) return "Добавьте хотя бы одну строчную букву.";
    if (!/\d/.test(value)) return "Добавьте хотя бы одну цифру.";
    return "";
  }

  function validatePassword() {
    const value = passwordInput.value;
    if (!value) return setFieldState(passwordInput, "password-error", "Введите пароль.");
    return setFieldState(passwordInput, "password-error", passwordProblem(value));
  }

  function validateConfirmation() {
    const value = confirmPasswordInput.value;
    if (!value) return setFieldState(confirmPasswordInput, "confirm-password-error", "Повторите пароль.");
    if (value !== passwordInput.value) {
      return setFieldState(confirmPasswordInput, "confirm-password-error", "Пароли не совпадают.");
    }
    return setFieldState(confirmPasswordInput, "confirm-password-error", "");
  }

  function resetEmailVerification() {
    emailVerified = false;
    demoVerificationCode = "";
    verificationBox.hidden = true;
    verificationCodeInput.value = "";
    $("demo-code").hidden = true;
    $("verification-note").textContent = "";
    emailStatus.textContent = "Почта ещё не подтверждена";
    emailStatus.classList.remove("is-verified");
    sessionStorage.removeItem(STORAGE_KEYS.verification);
  }

  function makeVerificationCode() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function prepareEmailDraft(code, address) {
    const subject = "Подтверждение регистрации — Картофельная кухня";
    const body = [
      "Здравствуйте!",
      "",
      "Код подтверждения для учебного проекта «Картофельная кухня»: " + code,
      "",
      "Если вы не запрашивали регистрацию, просто проигнорируйте это письмо."
    ].join("\n");
    const mailto = "mailto:" + address
      + "?subject=" + encodeURIComponent(subject)
      + "&body=" + encodeURIComponent(body);

    // mailto только открывает черновик письма; отправку выполняет сам пользователь.
    window.location.href = mailto;
  }

  $("email-verify-button").addEventListener("click", () => {
    if (!validateEmail()) return;

    const address = emailInput.value.trim();
    demoVerificationCode = makeVerificationCode();
    const expiresAt = Date.now() + 10 * 60 * 1000;
    sessionStorage.setItem(STORAGE_KEYS.verification, JSON.stringify({
      email: address,
      code: demoVerificationCode,
      expiresAt
    }));

    verificationBox.hidden = false;
    $("verification-note").textContent = "Откроется черновик письма на указанный адрес. Отправьте его, затем вернитесь и введите код. Для учебного проекта код также показан ниже.";
    $("demo-code").textContent = "Демо-код: " + demoVerificationCode;
    $("demo-code").hidden = false;
    emailStatus.textContent = "Ожидается подтверждение";
    emailStatus.classList.remove("is-verified");

    prepareEmailDraft(demoVerificationCode, address);
  });

  $("check-code-button").addEventListener("click", () => {
    const enteredCode = verificationCodeInput.value.trim();
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.verification) || "null");
    } catch (error) {
      saved = null;
    }

    if (!saved || saved.email !== emailInput.value.trim() || Date.now() > saved.expiresAt) {
      $("verification-note").textContent = "Срок действия кода истёк или адрес изменился. Запросите новый код.";
      emailVerified = false;
      return;
    }

    if (enteredCode !== saved.code) {
      $("verification-note").textContent = "Код не подошёл. Проверьте письмо и попробуйте ещё раз.";
      verificationCodeInput.setAttribute("aria-invalid", "true");
      emailVerified = false;
      return;
    }

    emailVerified = true;
    verificationCodeInput.setAttribute("aria-invalid", "false");
    emailStatus.textContent = "Электронная почта подтверждена";
    emailStatus.classList.add("is-verified");
    $("verification-note").textContent = "Готово. Адрес электронной почты подтверждён.";
    $("demo-code").hidden = true;
  });

  emailInput.addEventListener("input", () => {
    resetEmailVerification();
    if (emailInput.closest(".field").classList.contains("is-invalid")) validateEmail();
  });

  loginInput.addEventListener("blur", validateLogin);
  emailInput.addEventListener("blur", validateEmail);
  passwordInput.addEventListener("blur", () => {
    validatePassword();
    if (confirmPasswordInput.value) validateConfirmation();
  });
  confirmPasswordInput.addEventListener("blur", validateConfirmation);
  passwordInput.addEventListener("input", () => {
    if (confirmPasswordInput.value) validateConfirmation();
  });

  captchaInput.addEventListener("change", () => {
    $("captcha-error").textContent = captchaInput.checked ? "" : "Подтвердите, что вы не робот.";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    formStatus.textContent = "";

    const validLogin = validateLogin();
    const validEmail = validateEmail();
    const validPassword = validatePassword();
    const validConfirmation = validateConfirmation();
    const validCaptcha = captchaInput.checked;

    $("captcha-error").textContent = validCaptcha ? "" : "Подтвердите, что вы не робот.";

    if (!validLogin || !validEmail || !validPassword || !validConfirmation || !validCaptcha) {
      formStatus.textContent = "Проверьте поля, отмеченные красным, и повторите попытку.";
      return;
    }

    if (!emailVerified) {
      formStatus.textContent = "Сначала подтвердите адрес электронной почты.";
      emailStatus.textContent = "Требуется подтверждение";
      emailStatus.classList.remove("is-verified");
      return;
    }

    const account = {
      login: loginInput.value.trim(),
      email: emailInput.value.trim(),
      registeredAt: new Date().toLocaleString("ru-RU")
    };

    // Пароль не записываем в sessionStorage или localStorage.
    sessionStorage.setItem(STORAGE_KEYS.registration, JSON.stringify(account));
    sessionStorage.removeItem(STORAGE_KEYS.verification);
    window.location.href = window.location.pathname + "?page=account";
  });
}
